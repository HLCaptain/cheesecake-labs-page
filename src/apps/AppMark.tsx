import { apps, type AppId } from './apps'

/** Dropping `icons/<id>.svg` in place replaces an app's mark everywhere; no code changes. */
const files = import.meta.glob<string>('./icons/*.svg', { eager: true, query: '?url', import: 'default' })

export default function AppMark({ id, size = 48 }: { id: AppId; size?: number }) {
  const file = files[`./icons/${id}.svg`]
  const style = { width: size, height: size, fontSize: size * 0.56 }
  return file ? (
    <img src={file} alt="" className="app-mark" style={style} />
  ) : (
    <span className="app-mark app-mark-letter" style={style} aria-hidden="true">{apps[id].name[0]}</span>
  )
}
