import { useLayoutEffect, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Router } from 'react-router-dom'
import { currentLocation, navigator, startTravel } from './travel'

/** The router of both builds: paths on Cloudflare, hashes on GitHub Pages. */
export default function TravelRouter({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(currentLocation)
  useLayoutEffect(() => startTravel((next) => flushSync(() => setLocation(next))), [])
  return <Router location={location} navigator={navigator}>{children}</Router>
}
