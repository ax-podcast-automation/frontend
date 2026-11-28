import { useId, useRef, useState } from 'react'
import { NavLink, useMatch } from 'react-router-dom'
import inactiveMic from '../../assets/figma/microphone.svg'
import articleEntryMic from '../../features/podcast/assets/article-entry/nav-microphone.svg'

const homeIconPath = 'M6.528 13.872V8.976H9.792V13.872H13.872V7.344H16.32L8.16 0L0 7.344H2.448V13.872H6.528Z'

export function Sidebar() {
  const isHome = !!useMatch('/')
  const isCreation = !!useMatch('/podcasts/new/*')
  const homeIconOutline = isHome ? '#172554' : '#000'
  const homeIconClip = useId()
  const [menuOpen, setMenuOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const closeMenu = () => setMenuOpen(false)

  return (
    <aside className={isHome ? 'sidebar sidebar--home' : isCreation ? 'sidebar sidebar--creation' : 'sidebar'} onKeyDown={(event) => {
      if (event.key === 'Escape' && menuOpen) {
        closeMenu()
        toggleRef.current?.focus()
      }
    }}>
      <div className="sidebar-header">
        <NavLink to="/" className="brand" onClick={closeMenu}>VOU 국제캠퍼스</NavLink>
        <button ref={toggleRef} type="button" className="menu-toggle flex items-center justify-center md:hidden" aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'} aria-expanded={menuOpen} aria-controls="sidebar-menu" onClick={() => setMenuOpen(!menuOpen)}>
          <span className={`hamburger ${menuOpen ? 'is-open' : ''}`} aria-hidden="true"><span /><span /><span /></span>
        </button>
      </div>
      <div id="sidebar-menu" className={`sidebar-menu ${menuOpen ? 'is-open' : ''}`}>
        <nav aria-label="주 메뉴" className="sidebar-nav">
          <NavLink to="/" end className="nav-item home-link" onClick={() => {
            if (menuOpen) toggleRef.current?.focus()
            closeMenu()
          }}>
            <svg className="home-icon figma-icon" width="16.32" height="13.872" viewBox="0 0 16.32 13.872" preserveAspectRatio="none" aria-hidden="true">
              <clipPath id={homeIconClip}><path d={homeIconPath} /></clipPath>
              <path d={homeIconPath} fill={isHome ? homeIconOutline : '#F8F9FB'} />
              <path d={homeIconPath} fill="none" stroke={homeIconOutline} strokeWidth="2" clipPath={`url(#${homeIconClip})`} />
              <path d="M6 13.422h5" stroke={homeIconOutline} strokeWidth="0.9" />
            </svg>
            <span>홈</span>
          </NavLink>
          <NavLink to="/podcasts/new" className="nav-item create-link" onClick={() => {
            if (menuOpen) toggleRef.current?.focus()
            closeMenu()
          }}>
            <span className="creation-nav-icon">
              <img className="figma-icon" src={isCreation ? articleEntryMic : inactiveMic} alt="" />
              {isCreation && <span className="creation-mic-fill" />}
            </span>
            <span>팟캐스트 만들기</span>
          </NavLink>
        </nav>
      </div>
    </aside>
  )
}
