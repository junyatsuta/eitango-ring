import { Navigate, Route, Routes } from 'react-router-dom';
import Flagged from './pages/Flagged';
import LevelList from './pages/LevelList';
import Removed from './pages/Removed';
import RingList from './pages/RingList';
import SpotCheck from './pages/SpotCheck';
import Study from './pages/Study';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LevelList />} />
      <Route path="/levels/:levelId" element={<RingList />} />
      <Route path="/levels/:levelId/rings/:ring" element={<Study />} />
      <Route path="/check" element={<SpotCheck />} />
      <Route path="/removed" element={<Removed />} />
      <Route path="/flagged" element={<Flagged />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
