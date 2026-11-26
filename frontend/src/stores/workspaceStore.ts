import { create } from 'zustand';
import { Brand } from '@/lib/types';
import { api } from '@/lib/api';
import { getQueryClient } from '@/providers/QueryProvider';
import { queryKeys } from '@/lib/queryKeys';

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
    let storedBrandId: string | null = null;
    if (typeof window !== 'undefined') {
      storedBrandId = localStorage.getItem('active_brand_id');
    }
    const currentBrandId = get().activeBrandId ?? (storedBrandId ? Number(storedBrandId) : null);

    if (currentBrandId) {
      active = brands.find((b) => b.id === Number(currentBrandId)) || null;
    }
    if (!active && brands.length > 0) {
      active = brands[0];
      if (typeof window !== 'undefined') {
        localStorage.setItem('active_brand_id', String(active.id));
      }
    }

    set({
      brands,
      activeBrand: active,
      activeBrandId: active?.id ?? null,
      isLoadingBrands: false,
    });
  },

  setActiveBrandId: (id) => {
    if (typeof window !== 'undefined') {
      if (id !== null) {
        localStorage.setItem('active_brand_id', String(id));
      } else {
        localStorage.removeItem('active_brand_id');
      }
    }
    const brand = get().brands.find((b) => b.id === id) || null;
    set({ activeBrandId: id, activeBrand: brand });
  },

  setActiveBrand: (brand) => {
    if (typeof window !== 'undefined') {
      if (brand) {
        localStorage.setItem('active_brand_id', String(brand.id));
      } else {
        localStorage.removeItem('active_brand_id');
      }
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
