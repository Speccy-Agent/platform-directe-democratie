import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { motionTypeForRole } from '@/constants/motionFilters'
import { brand } from '@/config/branding'

/**
 * Voettekst volgens ontwerp "04 - poldergroen": een lichte laag op papier,
 * met een dunne lijn erboven en de kolommen in de rustige tekstkleur.
 */
export const Footer = () => {
  const location = useLocation()
  const { userRole, isAdmin } = useAuth()

  // Dezelfde naam als op het indienformulier: een burger dient een
  // burgermotie in, een raadslid of griffier een raadsmotie.
  const indienenLabel = `${motionTypeForRole(userRole, isAdmin || userRole === 'moderator')} indienen`

  // Don't show footer on auth page
  if (location.pathname === '/auth') {
    return null
  }

  const currentYear = new Date().getFullYear()

  return (
    <footer className="mt-14 border-t border-rule py-11 text-[13.5px] text-ink3">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="animate-fade-in">
            <div className="mb-4 flex items-center gap-3">
              <span className="block h-3 w-3 rounded-[3px] bg-petrol" aria-hidden="true" />
              <span className="font-display text-[20px] font-bold tracking-[-0.02em] text-ink">
                {brand.name}
              </span>
            </div>
            <p className="text-[13.5px] leading-relaxed text-ink3">
              Democratische participatie voor alle Nederlandse gemeenten
            </p>
          </div>

          {/* Platform */}
          <div className="animate-fade-in" style={{ animationDelay: '0.1s' }}>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-petrol">
              Platform
            </h3>
            <ul className="space-y-2">
              <li>
                <Link to="/moties" className="text-ink2 transition-colors hover:text-petrol">
                  Alle moties
                </Link>
              </li>
              <li>
                <Link to="/motie-indienen" className="text-ink2 transition-colors hover:text-petrol">
                  {indienenLabel}
                </Link>
              </li>
              <li>
                <Link to="/community" className="text-ink2 transition-colors hover:text-petrol">
                  Community
                </Link>
              </li>
              <li>
                <Link to="/gemeenten" className="text-ink2 transition-colors hover:text-petrol">
                  Gemeenten
                </Link>
              </li>
              <li>
                <Link to="/profiel" className="text-ink2 transition-colors hover:text-petrol">
                  Mijn profiel
                </Link>
              </li>
            </ul>
          </div>

          {/* Juridisch */}
          <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-petrol">
              Juridisch
            </h3>
            <ul className="space-y-2">
              <li>
                <Link to="/privacy-voorwaarden" className="text-ink2 transition-colors hover:text-petrol">
                  Privacy &amp; voorwaarden
                </Link>
              </li>
              <li>
                <a href="#" className="text-ink2 transition-colors hover:text-petrol">
                  Gebruiksvoorwaarden
                </a>
              </li>
              <li>
                <a href="#" className="text-ink2 transition-colors hover:text-petrol">
                  Cookiebeleid
                </a>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="animate-fade-in" style={{ animationDelay: '0.3s' }}>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-petrol">
              Contact
            </h3>
            <ul className="space-y-2">
              <li>
                <a href={`mailto:${brand.contactEmail}`} className="text-ink2 transition-colors hover:text-petrol">
                  {brand.contactEmail}
                </a>
              </li>
              <li>
                <Link to="/help-ondersteuning" className="text-ink2 transition-colors hover:text-petrol">
                  Help &amp; ondersteuning
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between border-t border-rule pt-6 md:flex-row">
          <p className="text-[13px] text-ink3">
            © {currentYear} {brand.name}. Alle rechten voorbehouden.
          </p>
          <p className="mt-4 text-[13px] text-ink3 md:mt-0">
            Gemaakt voor democratische participatie in Nederland
          </p>
        </div>
      </div>
    </footer>
  )
}
