import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModelConfig } from '@/config/models';

interface ModelState {
  // Selected model (null = use default)
  selectedModel: ModelConfig | null;

  // Actions
  setSelectedModel: (model: ModelConfig) => void;
  clearSelectedModel: () => void;
}

export const useModelStore = create<ModelState>()(
  persist(
    (set) => ({
      selectedModel: null,

      setSelectedModel: (model) => set({ selectedModel: model }),

      clearSelectedModel: () => set({ selectedModel: null }),
    }),
    {
      name: 'pydra-model',
    }
  )
);
