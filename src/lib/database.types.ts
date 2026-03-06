export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          preferred_language: 'ko' | 'en'
          preferred_theme: 'light' | 'dark'
          created_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          preferred_language?: 'ko' | 'en'
          preferred_theme?: 'light' | 'dark'
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          preferred_language?: 'ko' | 'en'
          preferred_theme?: 'light' | 'dark'
        }
      }
      places: {
        Row: {
          id: string
          user_id: string
          city_name_en: string
          city_name_ko: string
          country_en: string
          country_ko: string
          latitude: number
          longitude: number
          status: 'visited' | 'bucket'
          note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          city_name_en: string
          city_name_ko: string
          country_en: string
          country_ko: string
          latitude: number
          longitude: number
          status: 'visited' | 'bucket'
          note?: string | null
          created_at?: string
        }
        Update: {
          city_name_en?: string
          city_name_ko?: string
          country_en?: string
          country_ko?: string
          latitude?: number
          longitude?: number
          status?: 'visited' | 'bucket'
          note?: string | null
        }
      }
      photos: {
        Row: {
          id: string
          place_id: string
          storage_path: string
          display_order: number
          uploaded_at: string
        }
        Insert: {
          id?: string
          place_id: string
          storage_path: string
          display_order?: number
          uploaded_at?: string
        }
        Update: {
          storage_path?: string
          display_order?: number
        }
      }
    }
  }
}
