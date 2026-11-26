import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Landing from '@/pages/Landing';
import ReportProblem from '@/pages/ReportProblem';
import Chatbot from '@/pages/Chatbot';
import Schemes from '@/pages/Schemes';
import MyReports from '@/pages/MyReports';
import AllReports from '@/pages/AllReports';
import DigiPinGallery from '@/pages/DigiPinGallery';
import PanchayatLogin from '@/pages/PanchayatLogin';
import PanchayatDashboard from '@/pages/PanchayatDashboard';
import ManagerLogin from '@/pages/ManagerLogin';
import CitizenLogin from '@/pages/CitizenLogin';
import ManagerDashboard from '@/pages/ManagerDashboard';
import NotFound from '@/pages/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/report" element={<ReportProblem />} />
        <Route path="/chat" element={<Chatbot />} />
        <Route path="/schemes" element={<Schemes />} />
        <Route path="/my-reports" element={<MyReports />} />
        <Route path="/all-reports" element={<AllReports />} />
        <Route path="/digipin-gallery" element={<DigiPinGallery />} />
        <Route path="/panchayat-login" element={<PanchayatLogin />} />
        <Route path="/panchayat-dashboard" element={<PanchayatDashboard />} />
        <Route path="/citizen-login" element={<CitizenLogin />} />
        <Route path="/manager-login" element={<ManagerLogin />} />
        <Route path="/manager-dashboard" element={<ManagerDashboard />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
