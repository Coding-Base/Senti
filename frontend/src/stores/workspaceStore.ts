import { create } from 'zustand';
import { Brand } from '@/lib/types';
import { api } from '@/lib/api';

interface WorkspaceState {
  brands: Brand[];
  activeBrand: Brand | null;
  isLoadingBrands: boolean;
  
  fetchBrands: (workspaceId: number) => Promise<void>;
  setActiveBrand: (brand: Brand | null) => void;
  createBrand: (workspaceId: number, name: string, logoUrl?: string) => Promise<Brand>;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  brands: [],
  activeBrand: null,
  isLoadingBrands: false,

  fetchBrands: async (workspaceId) => {
    try {
      set({ isLoadingBrands: true });
      const brands = await api.get<Brand[]>('/auth/brands/', {
        params: { workspace_id: workspaceId },
      });
      
      let active = null;
      const storedBrandId = localStorage.getItem('active_brand_id');
      if (storedBrandId) {
        active = brands.find((b) => b.id === Number(storedBrandId)) || null;
      }
      if (!active && brands.length > 0) {
        active = brands[0];
        localStorage.setItem('active_brand_id', String(active.id));
      }

      set({ brands, activeBrand: active, isLoadingBrands: false });
    } catch (error) {
      console.error('Failed to fetch brands:', error);
      set({ isLoadingBrands: false });
    }
  },

  setActiveBrand: (brand) => {
    if (brand) {
      localStorage.setItem('active_brand_id', String(brand.id));
    } else {
      localStorage.removeItem('active_brand_id');
    }
    set({ activeBrand: brand });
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
    }));
    return brand;
  },
}));
