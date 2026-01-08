
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState, Patient, Official, Doctor } from './types.ts';

const LOCAL_STORAGE_KEY = 'kir_smart_data_backup';
const CLOUD_CONFIG_KEY = 'kir_smart_cloud_config';

const getCloudConfig = () => {
  const saved = localStorage.getItem(CLOUD_CONFIG_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      return null;
    }
  }
  return null;
};

const config = getCloudConfig();
const supabaseUrl = config?.url || '';
const supabaseAnonKey = config?.key || '';

export let supabase: SupabaseClient | null = (supabaseUrl && supabaseAnonKey && supabaseUrl !== 'your_project_url') 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

const mapFromDb = (p: any): Patient => ({
  id: p.id,
  name: p.name || '',
  pob: p.pob || '',
  dob: p.dob || '',
  occupation: p.occupation || '',
  address: p.address || '',
  purpose: p.purpose || '',
  type: p.type,
  createdAt: p.created_at || p.createdAt || new Date().toISOString(),
  serialNumber: Number(p.serial_number || p.serialNumber || 0),
  year: Number(p.year || new Date().getFullYear()),
  weight: p.weight || '',
  height: p.height || '',
  bloodPressure: p.blood_pressure || p.bloodPressure || '',
  bloodGroup: p.blood_group || p.bloodGroup || '',
  colorBlindResult: p.color_blind_result || p.colorBlindResult || 'TIDAK BUTA WARNA',
  tattooResult: p.tattoo_result || p.tattooResult || 'TIDAK BERTATO',
  tattooLocation: p.tattoo_location || p.tattooLocation || '',
  piercingResult: p.piercing_result || p.piercingResult || 'TIDAK BERTINDIK',
  piercingLocation: p.piercing_location || p.piercingLocation || '',
});

const mapToDb = (p: Patient) => ({
  id: p.id,
  name: p.name,
  pob: p.pob,
  dob: p.dob,
  occupation: p.occupation,
  address: p.address,
  purpose: p.purpose,
  type: p.type,
  created_at: p.createdAt,
  serial_number: p.serialNumber,
  year: p.year,
  weight: p.weight,
  height: p.height,
  blood_pressure: p.bloodPressure,
  blood_group: p.bloodGroup,
  color_blind_result: p.colorBlindResult,
  tattoo_result: p.tattooResult,
  tattoo_location: p.tattooLocation,
  piercing_result: p.piercingResult,
  piercing_location: p.piercingLocation,
});

const getLocalState = (): AppState => {
  const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!saved) return { patients: [], officials: [], doctors: [] };
  try {
    return JSON.parse(saved);
  } catch {
    return { patients: [], officials: [], doctors: [] };
  }
};

const saveLocalState = (state: Partial<AppState>) => {
  const current = getLocalState();
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...current, ...state }));
};

export const storageService = {
  get isConfigured() {
    return !!supabase;
  },
  
  saveConfig: (url: string, key: string) => {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify({ url, key }));
    window.location.reload();
  },

  resetConfig: () => {
    localStorage.removeItem(CLOUD_CONFIG_KEY);
    window.location.reload();
  },

  getCloudSql: () => `
CREATE TABLE IF NOT EXISTS officials (id TEXT PRIMARY KEY, name TEXT NOT NULL, nip TEXT, sip TEXT, rank TEXT, position TEXT);
CREATE TABLE IF NOT EXISTS doctors (id TEXT PRIMARY KEY, name TEXT NOT NULL, nip TEXT, sip TEXT, rank TEXT, position TEXT);
CREATE TABLE IF NOT EXISTS patients (id TEXT PRIMARY KEY, name TEXT NOT NULL, pob TEXT, dob DATE, occupation TEXT, address TEXT, purpose TEXT, type TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), serial_number INTEGER, year INTEGER, weight TEXT, height TEXT, blood_pressure TEXT, blood_group TEXT, color_blind_result TEXT, tattoo_result TEXT, tattoo_location TEXT, piercing_result TEXT, piercing_location TEXT);
ALTER TABLE officials ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Access" ON officials;
CREATE POLICY "Public Access" ON officials FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public Access" ON doctors;
CREATE POLICY "Public Access" ON doctors FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public Access" ON patients;
CREATE POLICY "Public Access" ON patients FOR ALL USING (true) WITH CHECK (true);
  `,

  loadState: async (): Promise<AppState> => {
    if (!supabase) return getLocalState();
    try {
      const [patientsRes, officialsRes, doctorsRes] = await Promise.all([
        supabase.from('patients').select('*').order('created_at', { ascending: false }),
        supabase.from('officials').select('*'),
        supabase.from('doctors').select('*')
      ]);
      if (patientsRes.error) throw patientsRes.error;
      const state = {
        patients: (patientsRes.data || []).map(mapFromDb),
        officials: (officialsRes.data || []),
        doctors: (doctorsRes.data || []),
        activeOfficialId: localStorage.getItem('active_official') || undefined,
        activeDoctorId: localStorage.getItem('active_doctor') || undefined
      };
      saveLocalState(state);
      return state;
    } catch (error: any) {
      return getLocalState();
    }
  },

  savePatient: async (patient: Patient) => {
    if (!supabase) {
      const state = getLocalState();
      saveLocalState({ patients: [patient, ...state.patients] });
      return;
    }
    const { error } = await supabase.from('patients').insert([mapToDb(patient)]);
    if (error) throw error;
  },

  updatePatient: async (patient: Patient) => {
    if (!supabase) {
      const state = getLocalState();
      saveLocalState({ patients: state.patients.map(p => p.id === patient.id ? patient : p) });
      return;
    }
    const { error } = await supabase.from('patients').update(mapToDb(patient)).eq('id', patient.id);
    if (error) throw error;
  },

  deletePatient: async (id: string) => {
    if (!supabase) {
      const state = getLocalState();
      saveLocalState({ patients: state.patients.filter(p => p.id !== id) });
      return;
    }
    const { error } = await supabase.from('patients').delete().eq('id', id);
    if (error) throw error;
  },

  syncMaster: async (key: 'officials' | 'doctors', data: any[]) => {
    if (!supabase) {
      saveLocalState({ [key]: data });
      return;
    }
    const table = key === 'officials' ? 'officials' : 'doctors';
    try {
      await supabase.from(table).delete().neq('id', 'temp_placeholder');
      if (data.length > 0) {
        const { error: insError } = await supabase.from(table).insert(data);
        if (insError) throw insError;
      }
    } catch (e) {
      throw e;
    }
  },

  generateId: () => Math.random().toString(36).substr(2, 9)
};
