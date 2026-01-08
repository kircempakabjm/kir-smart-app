
import React, { useState, useEffect, useCallback } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout.tsx';
import Dashboard from './pages/Dashboard.tsx';
import MasterData from './pages/MasterData.tsx';
import LetterForm from './pages/LetterForm.tsx';
import Reports from './pages/Reports.tsx';
import PrintLetter from './pages/PrintLetter.tsx';
import SessionSelector from './components/SessionSelector.tsx';
import { AppState, LetterType, Patient } from './types.ts';
import { storageService } from './storage.ts';

const DataSynchronizer: React.FC<{ children: React.ReactNode, onSync: () => void }> = ({ children, onSync }) => {
  const location = useLocation();
  useEffect(() => {
    onSync();
  }, [location.pathname, onSync]);
  return <>{children}</>;
};

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    patients: [],
    officials: [],
    doctors: [],
    activeOfficialId: undefined,
    activeDoctorId: undefined
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isBypassingSession, setIsBypassingSession] = useState(false);

  const refreshData = useCallback(async () => {
    const data = await storageService.loadState();
    setState(prev => ({
      ...data,
      activeOfficialId: prev.activeOfficialId || data.activeOfficialId,
      activeDoctorId: prev.activeDoctorId || data.activeDoctorId
    }));
  }, []);

  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      await refreshData();
      setIsLoading(false);
    };
    init();

    const interval = setInterval(() => {
      if (storageService.isConfigured) refreshData();
    }, 30000);
    
    return () => clearInterval(interval);
  }, [refreshData]);

  const setSession = (officialId: string, doctorId: string) => {
    localStorage.setItem('active_official', officialId);
    localStorage.setItem('active_doctor', doctorId);
    setState(prev => ({
      ...prev,
      activeOfficialId: officialId,
      activeDoctorId: doctorId
    }));
    setIsBypassingSession(false);
  };

  const clearSession = () => {
    localStorage.removeItem('active_official');
    localStorage.removeItem('active_doctor');
    setState(prev => ({
      ...prev,
      activeOfficialId: undefined,
      activeDoctorId: undefined
    }));
  };

  const addPatient = async (patientData: Omit<Patient, 'id' | 'createdAt' | 'serialNumber' | 'year'>) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const patientsOfSameTypeInYear = state.patients.filter(p => p.year === currentYear && p.type === patientData.type);
    const maxSerial = patientsOfSameTypeInYear.reduce((max, p) => (p.serialNumber > max ? p.serialNumber : max), 0);
    
    const newPatient: Patient = {
      ...patientData,
      id: storageService.generateId(),
      createdAt: now.toISOString(),
      serialNumber: maxSerial + 1,
      year: currentYear
    };
    
    try {
      await storageService.savePatient(newPatient);
      setState(prev => ({ ...prev, patients: [newPatient, ...prev.patients] }));
    } catch (e: any) {
      alert("Gagal menyimpan: " + e.message);
    }
  };

  const updatePatient = async (updatedPatient: Patient) => {
    try {
      await storageService.updatePatient(updatedPatient);
      setState(prev => ({
        ...prev,
        patients: prev.patients.map(p => p.id === updatedPatient.id ? updatedPatient : p)
      }));
    } catch (e: any) {
      alert("Gagal memperbarui: " + e.message);
    }
  };

  const deletePatient = async (id: string) => {
    try {
      await storageService.deletePatient(id);
      setState(prev => ({
        ...prev,
        patients: prev.patients.filter(p => p.id !== id)
      }));
    } catch (e: any) {
      alert("Gagal menghapus: " + e.message);
    }
  };

  const updateMaster = async (key: 'officials' | 'doctors', data: any[]) => {
    setState(prev => ({ ...prev, [key]: data }));
    try {
      await storageService.syncMaster(key, data);
    } catch (e: any) {
      console.error("Gagal sinkronisasi cloud:", e.message);
    }
  };

  const showSelector = (!state.activeOfficialId || !state.activeDoctorId) && !isBypassingSession;

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="font-bold text-sm tracking-widest uppercase animate-pulse">Memuat Data...</p>
        </div>
      </div>
    );
  }

  return (
    <HashRouter>
      <DataSynchronizer onSync={refreshData}>
        {showSelector && (
          <SessionSelector 
            officials={state.officials} 
            doctors={state.doctors} 
            onConfirm={setSession}
            onBypass={() => setIsBypassingSession(true)}
          />
        )}
        
        <Routes>
          <Route path="/" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><Dashboard patients={state.patients} onDelete={deletePatient} onRefresh={refreshData} /></Layout>} />
          <Route path="/master/pejabat" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><MasterData type="pejabat" data={state.officials} onSave={(d) => updateMaster('officials', d)} /></Layout>} />
          <Route path="/master/dokter" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><MasterData type="dokter" data={state.doctors} onSave={(d) => updateMaster('doctors', d)} /></Layout>} />
          
          <Route path="/surat/sehat" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><LetterForm key="sehat" type={LetterType.HEALTH} onSubmit={addPatient} /></Layout>} />
          <Route path="/surat/buta-warna" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><LetterForm key="buta-warna" type={LetterType.COLOR_BLIND} onSubmit={addPatient} /></Layout>} />
          <Route path="/surat/tato" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><LetterForm key="tato" type={LetterType.NO_TATTOO} onSubmit={addPatient} /></Layout>} />
          <Route path="/surat/tindik" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><LetterForm key="tindik" type={LetterType.NO_PIERCING} onSubmit={addPatient} /></Layout>} />
          
          <Route path="/surat/edit/:id" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><LetterForm type={LetterType.ALL} patients={state.patients} onUpdate={updatePatient} /></Layout>} />
          <Route path="/surat/copy/:cloneId" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><LetterForm type={LetterType.ALL} patients={state.patients} onSubmit={addPatient} /></Layout>} />
          <Route path="/laporan" element={<Layout activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} officials={state.officials} doctors={state.doctors} onResetSession={clearSession}><Reports patients={state.patients} onDelete={deletePatient} /></Layout>} />
          
          <Route path="/surat/cetak/:id" element={<PrintLetter patients={state.patients} officials={state.officials} doctors={state.doctors} activeOfficialId={state.activeOfficialId} activeDoctorId={state.activeDoctorId} />} />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </DataSynchronizer>
    </HashRouter>
  );
};

export default App;
