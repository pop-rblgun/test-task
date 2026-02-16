import { useEffect, useRef } from 'react';
import type { Vehicle } from '../types';

/**
 * Расширяем глобальный объект window для работы с внешним скриптом Яндекс.Карт.
 * Используем интерфейсы вместо any там, где это критично для стабильности.
 */
declare global {
  interface Window {
    ymaps: {
      ready: (cb: () => void) => void;
      Map: any;
      Placemark: any;
    };
  }
}

interface MapProps {
  vehicles: Vehicle[];
  onMapClick?: (lat: number, lng: number) => void;
  isAddingMode?: boolean;
}

/** Настройки карты вынесены в константы для легкого изменения темы или дефолтных координат */
const MAP_CONFIG = {
  center: [59.93, 30.33],
  zoom: 10,
  controls: ['zoomControl', 'fullscreenControl'],
  markerPreset: 'islands#indigoDotIcon',
};

/**
 * Компонент-обертка над императивным API Яндекс.Карт.
 * Спроектирован с учетом жизненного цикла SPA: предотвращает дублирование инстансов
 * и корректно очищает ресурсы при размонтировании.
 */
export const VehicleMap = ({ vehicles, onMapClick, isAddingMode }: MapProps) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  
  /** 
   * Паттерн "Latest Ref": сохраняем актуальные значения пропсов без перезапуска основного эффекта.
   * Это предотвращает "засыпание" (stale closures) внутри событийных обработчиков Яндекса,
   * которые навешиваются один раз при инициализации.
   */
  const onClickRef = useRef(onMapClick);
  const modeRef = useRef(isAddingMode);

  useEffect(() => {
    onClickRef.current = onMapClick;
    modeRef.current = isAddingMode;
  }, [onMapClick, isAddingMode]);

  /**
   * Основной эффект управления картой.
   * Разделен на фазу инициализации Singleton-инстанса и фазу синхронизации данных.
   */
  useEffect(() => {
    if (!window.ymaps) return;

    window.ymaps.ready(() => {
      // Проверка на случай, если React уже удалил ноду из DOM к моменту готовности API
      if (!mapRef.current) return;

      // Инициализируем карту только если она еще не создана
      if (!mapInstance.current) {
        mapInstance.current = new window.ymaps.Map(mapRef.current, {
          center: MAP_CONFIG.center,
          zoom: MAP_CONFIG.zoom,
          controls: MAP_CONFIG.controls
        });

        // Слушатель вешается один раз. Благодаря Refs выше, он всегда видит актуальные функции.
        mapInstance.current.events.add('click', (e: any) => {
          const coords = e.get('coords');
          if (modeRef.current && onClickRef.current) {
            onClickRef.current(coords[0], coords[1]);
          }
        });
      }

      const map = mapInstance.current;

      // Визуальный отклик интерфейса на режим работы
      map.options.set('cursor', isAddingMode ? 'crosshair' : 'grab');

      /** 
       * Логика обновления маркеров. 
       * Примечание: .removeAll() + цикл — ок для <100 объектов. 
       * Для больших данных (>500) стоит рассмотреть ObjectManager для оптимизации производительности.
       */
      map.geoObjects.removeAll();
      
      vehicles.forEach((v) => {
        const marker = new window.ymaps.Placemark(
          [v.latitude, v.longitude],
          {
            balloonContentHeader: `<strong>${v.name}</strong>`,
            balloonContentBody: `
              <div style="font-family: sans-serif; font-size: 13px; color: #475569">
                ${v.model}<br/>
                <b style="color: #4f46e5; font-size: 15px;">$${v.price.toLocaleString()}</b>
              </div>
            `,
            hintContent: v.name
          },
          { preset: MAP_CONFIG.markerPreset }
        );
        map.geoObjects.add(marker);
      });

      // Автоматическое масштабирование камеры, чтобы охватить весь парк
      if (vehicles.length > 0 && !isAddingMode) {
        map.setBounds(map.geoObjects.getBounds(), {
          checkZoomRange: true, 
          zoomMargin: 50,
          duration: 400
        });
      }
    });

    /** 
     * Cleanup 
     * Яндекс.Карты создают тяжелые DOM-структуры и глобальные обработчики.
     * Без destroy() приложение начнет потреблять RAM в геометрической прогрессии.
     */
    return () => {
      if (mapInstance.current) {
        mapInstance.current.destroy();
        mapInstance.current = null;
      }
    };
  }, [vehicles, isAddingMode]);

  return (
    <div 
      ref={mapRef} 
      // accessibility: роль приложения позволяет скринридерам корректно обрабатывать карту
      role="application"
      aria-label="Интерактивная карта автопарка"
      className={`w-full h-full min-h-[550px] transition-all duration-500 bg-slate-100 ${
        isAddingMode ? 'ring-8 ring-indigo-500/30' : ''
      }`}
    />
  );
};