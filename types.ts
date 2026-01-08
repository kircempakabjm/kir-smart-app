
export enum LetterType {
  HEALTH = 'Surat Sehat',
  COLOR_BLIND = 'Surat Tidak Buta Warna',
  NO_TATTOO = 'Surat Tidak Bertato',
  NO_PIERCING = 'Surat Tidak Bertindik',
  ALL = 'Semua Jenis'
}

export interface Patient {
  id: string;
  name: string;
  pob: string; // Place of Birth
  dob: string; // Date of Birth
  occupation: string;
  address: string;
  purpose: string; // Keperluan Surat
  type: LetterType;
  createdAt: string;
  serialNumber: number; // Automatic sequence number
  year: number; // Automatic year for the sequence
  // Physical Exam (Specific for HEALTH type)
  weight?: string;
  height?: string;
  bloodPressure?: string;
  bloodGroup?: string;
  // Color Blind Result
  colorBlindResult?: 'TIDAK BUTA WARNA' | 'BUTA WARNA PARSIAL' | 'BUTA WARNA TOTAL';
  // Tattoo Result
  tattooResult?: 'TIDAK BERTATO' | 'BERTATO';
  tattooLocation?: string;
  // Piercing Result
  piercingResult?: 'TIDAK BERTINDIK' | 'BERTINDIK';
  piercingLocation?: string;
}

export interface Official {
  id: string;
  name: string;
  nip: string;
  sip: string;
  rank: string; // Pangkat/Golongan
  position: string; // Jabatan
}

export interface Doctor {
  id: string;
  name: string;
  nip: string;
  sip: string;
  rank: string; // Pangkat/Golongan
  position: string; // Jabatan
}

export interface AppState {
  patients: Patient[];
  officials: Official[];
  doctors: Doctor[];
  activeOfficialId?: string; // Currently on duty
  activeDoctorId?: string;   // Currently on duty
}
