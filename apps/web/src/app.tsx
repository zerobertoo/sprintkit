import { BrowserRouter, Route, Routes } from 'react-router'
import { MotionLevelConfig } from './components/motion-level-config.tsx'
import { HomeRoute } from './routes/home-route.tsx'
import { NotFoundRoute } from './routes/not-found-route.tsx'
import { RoomRoute } from './routes/room-route.tsx'
import { TeamAdminRoute, TeamCreateRoute, TeamInviteRoute } from './routes/team-routes.tsx'

export function App() {
  return (
    <MotionLevelConfig>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/r/:roomId" element={<RoomRoute />} />
          <Route path="/team" element={<TeamCreateRoute />} />
          <Route path="/t/:secret" element={<TeamInviteRoute />} />
          <Route path="/a/:secret" element={<TeamAdminRoute />} />
          <Route path="*" element={<NotFoundRoute />} />
        </Routes>
      </BrowserRouter>
    </MotionLevelConfig>
  )
}
