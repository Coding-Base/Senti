export type AssetType = 'LOGO' | 'MEDIA';

export const SLIDE_FONT_OPTIONS = [
  'Inter',
  'Poppins',
  'Montserrat',
  'Roboto',
  'Plus Jakarta Sans',
  'Arial',
] as const;

export const DARK_THEME_PRESET: SlideTheme = {
  name: 'Senti Executive Dark',
  primary_color: '#6366F1',
  secondary_color: '#0EA5E9',
  accent_color: '#10B981',
  background_color: '#0F172A',
  surface_color: '#1E293B',
  text_color: '#F8FAFC',
  muted_color: '#94A3B8',
  font_family: 'Inter',
};

export const LIGHT_THEME_PRESET: SlideTheme = {
  name: 'Senti Executive Light',
  primary_color: '#6366F1',
  secondary_color: '#0EA5E9',
  accent_color: '#10B981',
  background_color: '#FFFFFF',
  surface_color: '#F1F5F9',
  text_color: '#0F172A',
  muted_color: '#64748B',
  font_family: 'Inter',
};

export interface WorkspaceAsset {
  id: number;
  workspace: number;
  asset_type: AssetType;
  name: string;
  file_path: string;
  content_type: string;
  file_size: number;
  width: number;
  height: number;
  uploaded_by: number | null;
  created_at: string;
  content_url: string;
}

export interface WorkspaceBrandKit {
  id: number;
  workspace: number;
  name: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  background_color: string;
  surface_color: string;
  text_color: string;
  font_family: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceStoreSummary {
  workspace_id: number;
  logos: WorkspaceAsset[];
  logo_count: number;
  max_logos: number;
  media: WorkspaceAsset[];
  media_count: number;
  max_media: number;
  brand_kits: WorkspaceBrandKit[];
}

export interface SlideTheme {
  brand_kit_id?: number;
  name: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  background_color: string;
  surface_color: string;
  text_color: string;
  muted_color: string;
  font_family: string;
}

export type SlideElementType = 'text' | 'shape' | 'kpi' | 'table' | 'chart' | 'image';

export interface SlideElementStyle {
  fill?: string;
  color?: string;
  accentColor?: string;
  headerFill?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold';
  textAlign?: 'left' | 'center' | 'right';
  letterSpacing?: number;
  borderRadius?: number;
  padding?: number;
  opacity?: number;
  objectFit?: 'contain' | 'cover';
}

export interface SlideElement {
  id: string;
  type: SlideElementType;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  label?: string;
  value?: string;
  rows?: string[][];
  chartKey?: string;
  title?: string;
  assetId?: number;
  name?: string;
  dataBinding?: string;
  locked?: boolean;
  style?: SlideElementStyle;
}

export interface Slide {
  id: string;
  key?: string;
  title: string;
  elements: SlideElement[];
}

export interface SlideDeckResponse {
  id: number;
  campaign: {
    id: number;
    name: string;
    workspace_id: number;
    brand_name: string | null;
  };
  theme: SlideTheme;
  slides: Slide[];
  charts: Record<string, string>;
  updated_at: string;
}
