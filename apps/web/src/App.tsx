import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { unlockAudio } from '@learnival/game-sdk';
import { RotateHint } from './components/RotateHint';
import { Splash } from './components/Splash';
import HomePage from './pages/HomePage';
import ParentPage from './pages/ParentPage';
import PlayPage from './pages/PlayPage';
import ProfilePage from './pages/ProfilePage';
import { ProfileProvider, RequireProfile } from './profile';

export default function App() {
  const [started, setStarted] = useState(false);

  return (
    <>
      {!started ? (
        <Splash
          onStart={() => {
            // 必须在 click 里解锁音频（iOS Safari 要求）
            unlockAudio();
            setStarted(true);
          }}
        />
      ) : (
        <ProfileProvider>
          <Routes>
            <Route path="/" element={<RequireProfile><HomePage /></RequireProfile>} />
            <Route path="/profiles" element={<ProfilePage />} />
            <Route path="/play/:gameId" element={<RequireProfile><PlayPage /></RequireProfile>} />
            <Route path="/parent" element={<ParentPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ProfileProvider>
      )}
      <RotateHint />
    </>
  );
}
