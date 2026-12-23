import type { AppId } from './apps'

/** The studio's or an app's icon, from public/icons/. */
export default function AppIcon({ id, className = '', size = 104 }: { id: AppId | 'studio'; className?: string; size?: number }) {
  return <img className={`icon ${className}`} src={`${import.meta.env.BASE_URL}icons/${id}.svg`} alt="" width={size} height={size} draggable={false} />
}

/** At text size the shapes fill the tile. */
export const Mark = ({ id, className = '' }: { id: AppId | 'studio'; className?: string }) => <i className={`mark ${className}`}><AppIcon id={id} size={24} /></i>

/** The icon in a list; a change of page grows the app's field out of it. */
export const Lamp = ({ id }: { id: AppId }) => (
  <i className="lamp" aria-hidden="true">
    <i className="cf" />
    <Mark id={id} />
  </i>
)
