import { useRef, useState } from 'react'
import { NavLink, useMatch } from 'react-router-dom'
import inactiveMic from '../../assets/figma/microphone.svg'
import activeHome from '../../assets/figma/home/nav-home.svg'
import activeHomeLine from '../../assets/figma/home/nav-line.svg'
import articleEntryHome from '../../features/podcast/assets/article-entry/nav-home.svg'
import articleEntryHomeLine from '../../features/podcast/assets/article-entry/nav-line.svg'
import articleEntryMic from '../../features/podcast/assets/article-entry/nav-microphone.svg'
import orderHome from '../../features/podcast/assets/nav-home-order.svg'
import generationHome from '../../features/podcast/assets/nav-home-generation.svg'

export function Sidebar() {
  const isHome = !!useMatch('/')
  const isArticleEntry = !!useMatch('/podcasts/new')
  const isOrder = !!useMatch('/podcasts/new/order')
  const isCreation = !!useMatch('/podcasts/new/*')
  const homeIcon = isHome ? activeHome : isOrder ? orderHome : isArticleEntry ? articleEntryHome : generationHome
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
            <span className="home-icon">
              <img className="figma-icon" src={homeIcon} alt="" />
              <span className="home-icon-line">
                <img className="figma-icon" src={isHome ? activeHomeLine : articleEntryHomeLine} alt="" />
              </span>
            </span>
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
