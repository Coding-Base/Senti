import { create } from 'zustand';
import { Brand } from '@/lib/types';
import { api } from '@/lib/api';
import { getQueryClient } from '@/providers/QueryProvider';
import { queryKeys } from '@/lib/queryKeys';
import { safeStorage } from './authStore';

interface WorkspaceState {
  activeBrandId: number | null;
  activeBrand: Brand | null;
  brands: Brand[];
  isLoadingBrands: boolean;

  setActiveBrandId: (id: number | null) => void;
  setActiveBrand: (brand: Brand | null) => void;
  setBrandsData: (brands: Brand[]) => void;
  createBrand: (workspaceId: number, name: string, logoUrl?: string) => Promise<Brand>;
  fetchBrands: (workspaceId: number) => Promise<void>;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  brands: [],
  activeBrand: null,
  activeBrandId: null,
  isLoadingBrands: false,

  setBrandsData: (brands) => {
    let active: Brand | null = null;
    const storedBrandId = safeStorage.getItem('active_brand_id');
    const currentBrandId = get().activeBrandId ?? (storedBrandId ? Number(storedBrandId) : null);

    if (currentBrandId) {
      active = brands.find((b) => b.id === Number(currentBrandId)) || null;
    }
    if (!active && brands.length > 0) {
      active = brands[0];
      safeStorage.setItem('active_brand_id', String(active.id));
    }

    set({
      brands,
      activeBrand: active,
      activeBrandId: active?.id ?? null,
      isLoadingBrands: false,
    });
  },

  setActiveBrandId: (id) => {
    const numericId = id !== null ? Number(id) : null;
    if (numericId !== null) {
      safeStorage.setItem('active_brand_id', String(numericId));
    } else {
      safeStorage.removeItem('active_brand_id');
    }
    const brand = get().brands.find((b) => b.id === numericId) || null;
    set({ activeBrandId: numericId, activeBrand: brand });
  },

  setActiveBrand: (brand) => {
    if (brand) {
      safeStorage.setItem('active_brand_id', String(brand.id));
    } else {
      safeStorage.removeItem('active_brand_id');
    }
    set({ activeBrand: brand, activeBrandId: brand?.id ?? null });
  },

  createBrand: async (workspaceId, name, logoUrl) => {
    const brand = await api.post<Brand>('/auth/brands/', {
      workspace: workspaceId,
      name,
      logo_url: logoUrl,
    });
    set((state) => ({
      brands: [...state.brands, brand],
      activeBrand: state.activeBrand || brand,
      activeBrandId: state.activeBrandId || brand.id,
    }));
    try {
      getQueryClient().invalidateQueries({ queryKey: queryKeys.workspaces.brands(workspaceId) });
    } catch (_) {}
    return brand;
  },

  // Declarative backward-compatibility stub
  fetchBrands: async (workspaceId: number) => {
    try {
      getQueryClient().invalidateQueries({ queryKey: queryKeys.workspaces.brands(workspaceId) });
    } catch (_) {}
  },
}));
