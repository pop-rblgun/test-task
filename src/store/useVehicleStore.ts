import { create } from 'zustand';
import axios from 'axios';
import type { Vehicle } from '../types';

/** 
 * Конфигурация API. 
 * В продакшене выносится в .env файлы (например, VITE_API_URL).
 */
const API_URL = 'https://task.tspb.su/test-task/vehicles';

interface VehicleState {
  // State
  vehicles: Vehicle[];
  loading: boolean;
  error: string | null;

  // Actions
  fetchVehicles: () => Promise<void>;
  addVehicle: (vehicle: Omit<Vehicle, 'id'>) => void;
  updateVehicle: (id: number, data: Partial<Vehicle>) => void;
  deleteVehicle: (id: number) => void;
}

/**
 * Глобальное состояние автопарка.
 * Выбран Zustand: он не требует Context Provider, не имеет лишнего boilerplate (как Redux)
 * и позволяет подписываться на атомарные изменения стейта, что критично для производительности SPA.
 */
export const useVehicleStore = create<VehicleState>((set) => ({
  vehicles: [],
  loading: false,
  error: null,

  /**
   * Загрузка данных. 
   * Сбрасываем ошибку перед каждым запросом — это "правило хорошего тона" для UI,
   * чтобы старые сообщения об ошибках не вводили пользователя в заблуждение.
   */
  fetchVehicles: async () => {
    set({ loading: true, error: null });
    try {
      // Явно указываем ожидаемый тип данных от сервера
      const { data } = await axios.get<Vehicle[]>(API_URL);
      set({ vehicles: data, loading: false });
    } catch (err) {
      /**
       * В реальных проектах здесь должен стоять логгер (Sentry/LogRocket).
       * Для пользователя выводим дружелюбный текст, детали ошибки оставляем в консоли.
       */
      console.error('[VehicleStore] fetchVehicles failed:', err);
      set({ 
        error: 'Произошла ошибка при загрузке данных. Проверьте соединение.', 
        loading: false 
      });
    }
  },

  /**
   * Реализация Optimistic UI:
   * Поскольку тестовый бэкенд статичен, мы имитируем работу БД в локальном стейте.
   * В реальном приложении здесь был бы асинхронный POST запрос.
   */
  addVehicle: (newData) => {
    const newEntry: Vehicle = { 
      ...newData, 
      // Используем временный ID. В проде ID генерирует база данных.
      id: Date.now() 
    };
    
    set((state) => ({ 
      // Используем спред, чтобы соблюдать иммутабельность — базу реактивности React
      vehicles: [newEntry, ...state.vehicles] 
    }));
  },

  /**
   * Универсальное обновление через Partial.
   * Позволяет менять как одно поле, так и весь объект целиком.
   */
  updateVehicle: (id, updatedData) => {
    set((state) => ({
      vehicles: state.vehicles.map((v) => 
        // Мерджим старые данные с новыми через спред-оператор
        v.id === id ? { ...v, ...updatedData } : v
      ),
    }));
  },

  /**
   * Удаление сущности.
   * Используем filter, так как он возвращает новый массив, не мутируя старый.
   */
  deleteVehicle: (id) => {
    set((state) => ({
      vehicles: state.vehicles.filter((v) => v.id !== id),
    }));
  },
}));