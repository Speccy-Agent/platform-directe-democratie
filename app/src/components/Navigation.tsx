import React, { Fragment } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Disclosure, Menu, Transition } from '@headlessui/react'
import { Bars3Icon, XMarkIcon, UserCircleIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuth } from '@/contexts/AuthContext'
import { motionTypeForRole } from '@/constants/motionFilters'
import ThemeSwitcher from './ThemeSwitcher'
import NavbarGemeenteSelect from './NavbarGemeenteSelect'
import { LoginDropdown } from './LoginDropdown'
import { NotificationBell } from './NotificationBell'
import { ThemeAwareLogo } from './ThemeAwareLogo'
import ActivityTicker from './polder/ActivityTicker'

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}

export const Navigation = () => {
  const { user, userProfile, signOut, isAdmin, userRole, canCommentOrSubmitMotion, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  // De naam van het type hangt af van de rol: een burger dient een
  // burgermotie in, een raadslid of griffier een raadsmotie.
  const indienenLabel = `${motionTypeForRole(userRole, isAdmin || userRole === 'moderator')} indienen`

  // Don't show navigation on auth page
  if (location.pathname === '/auth') {
    return null
  }

  const handleSignOut = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    
    try {
      console.log('🔓 Navigation: Starting sign out...')
      await signOut()
      console.log('✅ Navigation: Sign out completed')
    } catch (error) {
      console.error('❌ Navigation: Sign out error:', error)
    }
  }

  const handleProfileClick = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    
    console.log('👤 Navigation: Profile click')
    navigate('/profiel')
  }

  const handleSubmitMotionClick = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }

    console.log('📝 Navigation: Plaats motie')
    navigate('/motie-indienen')
  }

  // Debug logging
  console.log('🧭 Navigation Debug:', {
    hasUser: !!user,
    hasProfile: !!userProfile,
    userRole,
    isAdmin,
    loading,
    canComment: canCommentOrSubmitMotion()
  })

  const navigation: Array<{
    name: string
    href: string
    current: boolean
    alleenGroot?: boolean
  }> = [
    { name: 'Home', href: '/', current: location.pathname === '/' },
    { name: 'Moties', href: '/moties', current: location.pathname === '/moties' },
    {
      name: 'Community',
      href: '/community',
      current: location.pathname.startsWith('/community'),
    },
    // Op smallere schermen past deze link niet naast de gemeenteknop; op
    // brede schermen wel. In het mobiele menu blijft hij altijd staan.
    {
      name: 'Gemeenten',
      href: '/gemeenten',
      current: location.pathname === '/gemeenten',
      alleenGroot: true,
    },
  ]

  // Add admin/moderator links based on role
  if (isAdmin) {
    navigation.push({ name: 'Admin', href: '/admin', current: location.pathname === '/admin' })
  } else if (userRole === 'moderator') {
    navigation.push({ name: 'Moderator', href: '/moderator', current: location.pathname === '/moderator' })
  }

  return (
    <Disclosure as="nav" className="sticky top-0 z-50 w-full bg-surface shadow-sm animate-fade-in">
      {({ open }) => (
        <>
          <div className="border-b border-rule">
            <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-6">
              <div className="flex items-center">
                <div className="flex-shrink-0 flex items-center">
                  <Link to="/" className="flex items-center">
                    <ThemeAwareLogo className="h-10 w-auto" />
                  </Link>
                </div>
                <div className="ml-6 hidden items-center gap-5 sm:flex">
                  {navigation.map((item) => (
                    <Link
                      key={item.name}
                      to={item.href}
                      className={classNames(
                        'text-[14.5px] font-medium transition-colors duration-200',
                        item.current
                          ? 'font-semibold text-ink'
                          : 'text-ink2 hover:text-ink',
                        item.alleenGroot ? 'hidden lg:inline-block' : ''
                      )}
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="ml-auto hidden items-center gap-3 sm:flex">
                <NavbarGemeenteSelect />
                <ThemeSwitcher />
                {user ? (
                  <>
                    <NotificationBell />
                    {(canCommentOrSubmitMotion() || isAdmin || userRole === 'moderator') && (
                      <Button asChild className="rounded-full px-4 font-semibold">
                        <Link to="/motie-indienen">{indienenLabel}</Link>
                      </Button>
                    )}
                    <Menu as="div" className="relative">
                      <div>
                        <Menu.Button className="flex h-8 w-8 items-center rounded-full bg-petrol-fill text-white focus:outline-none focus:ring-2 focus:ring-petrol focus:ring-offset-2">
                          <span className="sr-only">Open user menu</span>
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={userProfile?.avatar_url || ''} />
                            <AvatarFallback className="bg-petrol-fill text-white">
                              <UserCircleIcon className="h-6 w-6" />
                            </AvatarFallback>
                          </Avatar>
                        </Menu.Button>
                      </div>
                      <Transition
                        as={Fragment}
                        enter="transition ease-out duration-200"
                        enterFrom="transform opacity-0 scale-95"
                        enterTo="transform opacity-100 scale-100"
                        leave="transition ease-in duration-75"
                        leaveFrom="transform opacity-100 scale-100"
                        leaveTo="transform opacity-0 scale-95"
                      >
                        <Menu.Items className="absolute right-0 z-50 mt-2 w-48 origin-top-right rounded-[18px] bg-surface py-1 shadow-lg ring-1 ring-rule focus:outline-none">
                          <Menu.Item>
                            {({ active }) => (
                              <div
                                onClick={handleProfileClick}
                                className={classNames(
                                  active ? 'bg-surface2' : '',
                                  'block cursor-pointer px-4 py-2 text-sm text-ink2 hover:text-ink'
                                )}
                              >
                                Mijn Profiel
                              </div>
                            )}
                          </Menu.Item>
                          {(canCommentOrSubmitMotion() || isAdmin || userRole === 'moderator') && (
                            <Menu.Item>
                              {({ active }) => (
                                <div
                                  onClick={handleSubmitMotionClick}
                                  className={classNames(
                                    active ? 'bg-surface2' : '',
                                    'block cursor-pointer px-4 py-2 text-sm text-ink2 hover:text-ink'
                                  )}
                                >
                                  {indienenLabel}
                                </div>
                              )}
                            </Menu.Item>
                          )}
                          <Menu.Item>
                            {({ active }) => (
                              <div
                                onClick={handleSignOut}
                                className={classNames(
                                  active ? 'bg-surface2' : '',
                                  'block cursor-pointer px-4 py-2 text-sm text-ink2 hover:text-ink'
                                )}
                              >
                                Uitloggen
                              </div>
                            )}
                          </Menu.Item>
                        </Menu.Items>
                      </Transition>
                    </Menu>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <LoginDropdown />
                    <Button asChild className="rounded-full px-4 font-semibold">
                      <Link to="/auth">Registreer gratis</Link>
                    </Button>
                  </div>
                )}
              </div>

              {/* Mobile menu button */}
              <div className="-mr-2 flex items-center sm:hidden">
                <Disclosure.Button className="inline-flex items-center justify-center rounded-md p-2 text-ink2 transition-colors hover:bg-surface2 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-petrol">
                  <span className="sr-only">Open main menu</span>
                  {open ? (
                    <XMarkIcon className="block h-6 w-6" aria-hidden="true" />
                  ) : (
                    <Bars3Icon className="block h-6 w-6" aria-hidden="true" />
                  )}
                </Disclosure.Button>
              </div>
            </div>
          </div>

          <ActivityTicker />

          <Disclosure.Panel className="border-t border-rule bg-surface sm:hidden">
            <div className="px-3 pt-3 pb-1">
              <NavbarGemeenteSelect />
            </div>
            <div className="space-y-1 pt-2 pb-3">
              {navigation.map((item) => (
                <Disclosure.Button
                  key={item.name}
                  as={Link}
                  to={item.href}
                  className={classNames(
                    item.current
                      ? 'bg-surface2 text-petrol'
                      : 'text-ink2 hover:bg-surface2 hover:text-ink',
                    'block rounded-[14px] px-4 py-2 text-base font-medium transition-colors duration-200'
                  )}
                >
                  {item.name}
                </Disclosure.Button>
              ))}
            </div>
            {user ? (
              <div className="border-t border-rule px-4 pb-3 pt-4">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={userProfile?.avatar_url || ''} />
                      <AvatarFallback className="bg-petrol-fill text-white">
                        <UserCircleIcon className="h-8 w-8" />
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="ml-3 flex-1">
                    <div className="text-base font-medium text-ink">
                      {userProfile?.display_name || userProfile?.full_name || 'Gebruiker'}
                    </div>
                    <div className="text-sm text-ink3">{user.email}</div>
                  </div>
                  <div className="ml-3">
                    <NotificationBell />
                  </div>
                </div>
                <div className="mt-3 space-y-1">
                  <div
                    onClick={handleProfileClick}
                    className="cursor-pointer rounded-[14px] px-3 py-2 text-base font-medium text-ink2 transition-colors hover:bg-surface2 hover:text-ink"
                  >
                    Mijn Profiel
                  </div>
                  {(canCommentOrSubmitMotion() || isAdmin || userRole === 'moderator') && (
                    <Disclosure.Button
                      as={Link}
                      to="/motie-indienen"
                      className="block rounded-[14px] px-3 py-2 text-base font-medium text-ink2 transition-colors hover:bg-surface2 hover:text-ink"
                    >
                      Motie indienen
                    </Disclosure.Button>
                  )}
                  {(canCommentOrSubmitMotion() || isAdmin || userRole === 'moderator') && (
                    <div
                      onClick={handleSubmitMotionClick}
                      className="cursor-pointer rounded-[14px] px-3 py-2 text-base font-medium text-ink2 transition-colors hover:bg-surface2 hover:text-ink"
                    >
                      {indienenLabel}
                    </div>
                  )}
                  <div
                    onClick={handleSignOut}
                    className="cursor-pointer rounded-[14px] px-3 py-2 text-base font-medium text-ink2 transition-colors hover:bg-surface2 hover:text-ink"
                  >
                    Uitloggen
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2 border-t border-rule px-4 pb-3 pt-4">
                <div className="w-full">
                  <LoginDropdown />
                </div>
                <Button asChild className="w-full rounded-full font-semibold">
                  <Link to="/auth">Registreer gratis</Link>
                </Button>
              </div>
            )}
          </Disclosure.Panel>
        </>
      )}
    </Disclosure>
  )
}
