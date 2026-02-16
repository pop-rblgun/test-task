import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useVehicleStore } from './store/useVehicleStore';
import { VehicleMap } from './components/Map';
import { 
  Trash2, Edit3, Plus, Car, ChevronDown, ChevronUp, MapPin, X 
} from 'lucide-react';
import type { Vehicle } from './types';

/**
 * Основной компонент приложения.
 * Реализует паттерн Smart Component: управляет состоянием UI, 
 * координирует работу стора и дочерних презентационных компонентов.
 */
const App: React.FC = () => {
  // Селекторы стора. Извлекаем только необходимые экшены и данные.
  const { 
    vehicles, 
    fetchVehicles, 
    deleteVehicle, 
    updateVehicle, 
    addVehicle, 
    loading 
  } = useVehicleStore();
  
  // Состояния для управления таблицей
  const [sortKey, setSortKey] = useState<'year' | 'price'>('year');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  /** 
   * "Черновик" нового автомобиля. 
   * Используется для реализации двухэтапного флоу добавления: 
   * 1. Ввод данных -> 2. Выбор точки на карте.
   */
  const [pendingVehicle, setPendingVehicle] = useState<Omit<Vehicle, 'id' | 'latitude' | 'longitude'> | null>(null);

  // Инициализация данных при монтировании
  useEffect(() => { 
    fetchVehicles(); 
  }, [fetchVehicles]);

  /**
   * Мемоизированная сортировка. 
   * Предотвращает тяжелые вычисления при каждом рендере (например, при движении карты),
   * если данные или параметры сортировки не изменились.
   */
  const sortedVehicles = useMemo(() => {
    return [...vehicles].sort((a, b) => {
      const modifier = sortOrder === 'asc' ? 1 : -1;
      return (a[sortKey] - b[sortKey]) * modifier;
    });
  }, [vehicles, sortKey, sortOrder]);

  /** Изменение параметров сортировки: логика инверсии направления */
  const toggleSort = (key: 'year' | 'price') => {
    if (sortKey === key) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('desc');
    }
  };

  /** 
   * Двухэтапное добавление: сбор метаданных. 
   * В реальном приложении здесь должен быть вызов полноценного модального окна с валидацией.
   */
  const handleAddStart = () => {
    const name = prompt('Марка:');
    const model = prompt('Модель:');
    const year = prompt('Год выпуска:');
    const price = prompt('Цена ($):');

    if (name && model && year && price) {
      setPendingVehicle({
        name, 
        model, 
        year: Number(year), 
        price: Number(price), 
        color: 'white' 
      });
    }
  };

  /** Финализация добавления: получение координат из интерактивной карты */
  const handleMapSelection = useCallback((lat: number, lng: number) => {
    if (pendingVehicle) {
      addVehicle({ ...pendingVehicle, latitude: lat, longitude: lng });
      setPendingVehicle(null);
    }
  }, [pendingVehicle, addVehicle]);

  /** Редактирование существующей записи */
  const handleEdit = (v: Vehicle) => {
    const name = prompt('Изменить марку:', v.name);
    const model = prompt('Изменить модель:', v.model);
    const year = prompt('Изменить год выпуска:', v.year.toString());
    const price = prompt('Изменить цену ($):', v.price.toString());

    if (name && model && year && price) {
      updateVehicle(v.id, {
        name,
        model,
        year: Number(year),
        price: Number(price),
      });
    }
  };

  // Визуальный лоадер. role="status" важен для доступности.
  if (loading) return (
    <div className="h-screen w-full flex items-center justify-center bg-white" role="status">
      <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent shadow-sm"></div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#f8fafc] pb-20 font-sans selection:bg-indigo-100">
      <header className="bg-white/80 border-b border-slate-200 sticky top-0 z-[100] backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-6 sm:px-10 flex items-center h-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
              <Car className="text-white" size={22} />
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tighter uppercase">
              Auto<span className="text-indigo-600">Base</span>
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-6 sm:px-10 py-10 space-y-8">
        
        {/*Инструкция пользователю при выборе точки на карте */}
        {pendingVehicle && (
          <div className="bg-indigo-600 text-white p-5 rounded-[2rem] flex items-center justify-between shadow-xl shadow-indigo-100 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="flex items-center gap-4">
              <div className="p-2 bg-white/20 rounded-lg animate-pulse"><MapPin size={24} /></div>
              <div>
                <p className="font-black text-lg leading-tight">Почти готово!</p>
                <p className="text-indigo-100 text-sm">Укажите местоположение для {pendingVehicle.name} на карте ниже</p>
              </div>
            </div>
            <button 
              onClick={() => setPendingVehicle(null)}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
              aria-label="Отменить добавление"
            >
              <X size={24} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/*  Визуализация геоданных */}
          <section className="lg:col-span-8 space-y-4">
            <div className="rounded-[3rem] overflow-hidden shadow-2xl shadow-slate-200 border-[10px] border-white ring-1 ring-slate-100 h-[550px]">
              <VehicleMap 
                vehicles={vehicles} 
                onMapClick={handleMapSelection}
                isAddingMode={!!pendingVehicle}
              />
            </div>
          </section>

          {/* Информационный дашборд (скрывается на мобилках) */}
          <section className="lg:col-span-4 hidden lg:flex flex-col">
            <div className="flex-1 bg-indigo-600 rounded-[3rem] p-10 text-white shadow-2xl shadow-indigo-200 relative overflow-hidden group">
              <div className="relative z-10 flex flex-col h-full justify-between">
                <div>
                  <h3 className="text-indigo-100 font-bold text-xs uppercase tracking-widest mb-2 italic">Авто на карте</h3>
                  <div className="text-8xl font-black tracking-tighter transition-transform group-hover:scale-105 duration-500">
                    {vehicles.length}
                  </div>
                </div>
               
              </div>
              <MapPin className="absolute -bottom-10 -right-10 text-white/5" size={250} />
            </div>
          </section>
        </div>

        {/* Реестр объектов */}
        <section className="bg-white rounded-[3.5rem] shadow-xl shadow-slate-200/50 border border-slate-200 overflow-hidden">
          <div className="p-8 sm:p-10 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <h2 className="text-4xl font-black text-slate-800 tracking-tighter italic uppercase">Автопарк</h2>
              <button 
                onClick={handleAddStart}
                className="w-14 h-14 bg-indigo-600 hover:bg-slate-900 text-white rounded-full flex items-center justify-center transition-all active:scale-90 shadow-lg shadow-indigo-200 group border-none cursor-pointer outline-none focus:ring-4 focus:ring-indigo-100"
              >
                <Plus size={32} strokeWidth={3} className="group-hover:rotate-90 transition-transform duration-300" />
              </button>
            </div>

            {/* Управление представлением данных */}
            <div className="flex bg-slate-100 p-1.5 rounded-2xl shrink-0 border border-slate-200/50">
              <button 
                onClick={() => toggleSort('year')} 
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black transition-all ${sortKey === 'year' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
              >
                ГОД {sortKey === 'year' && (sortOrder === 'asc' ? <ChevronUp size={14}/> : <ChevronDown size={14}/>)}
              </button>
              <button 
                onClick={() => toggleSort('price')} 
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black transition-all ${sortKey === 'price' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
              >
                ЦЕНА {sortKey === 'price' && (sortOrder === 'asc' ? <ChevronUp size={14}/> : <ChevronDown size={14}/>)}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="text-[10px] uppercase font-black tracking-widest text-slate-400 bg-slate-50/50 border-b border-slate-50">
                  <th className="px-10 py-6">Объект</th>
                  <th className="px-10 py-6">Выпуск</th>
                  <th className="px-10 py-6">Оценка</th>
                  <th className="px-10 py-6 text-right">Управление</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedVehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-10 py-8">
                      <div className="flex items-center gap-5">
                        {/* Генерируем "аватар" из первых букв названия */}
                        <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 font-black text-xs group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300 shadow-inner leading-none uppercase">
                          {v.name[0]}{v.model[0]}
                        </div>
                        <div>
                          <div className="font-black text-slate-800 text-xl leading-none">{v.name}</div>
                          <div className="text-indigo-500 text-[10px] font-black uppercase tracking-widest mt-1.5">{v.model}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-8">
                      <span className="bg-slate-100 px-3 py-1.5 rounded-lg text-[11px] font-black text-slate-500 border border-slate-200/50">
                        {v.year}
                      </span>
                    </td>
                    <td className="px-10 py-8 font-black text-2xl tracking-tighter text-slate-900 italic">
                      ${v.price.toLocaleString()}
                    </td>
                    <td className="px-10 py-8 text-right">
                      {/* Группа действий: скрывается по умолчанию, плавно появляется при ховере на строку */}
                      <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-all transform translate-x-4 group-hover:translate-x-0">
                        <button 
                          onClick={() => handleEdit(v)} 
                          className="p-3 bg-white border border-slate-200 text-slate-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all shadow-sm"
                          aria-label="Редактировать объект"
                        >
                          <Edit3 size={18} />
                        </button>
                        <button 
                          onClick={() => deleteVehicle(v.id)} 
                          className="p-3 bg-white border border-slate-200 text-slate-400 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-sm"
                          aria-label="Удалить объект"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;