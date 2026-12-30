
import React from 'react'
import { Moon, Sun, Monitor } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useTheme } from '@/contexts/ThemeContext'

const ThemeSwitcher = () => {
  const { theme, setTheme, resolvedTheme } = useTheme()

  const getCurrentIcon = () => {
    if (theme === 'system') return <Monitor className="h-4 w-4" />
    return resolvedTheme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 px-0 text-gray-700 dark:text-ink2 hover:bg-gray-100/50 dark:hover:bg-gray-700/50 hover:scale-105 transform transition-all duration-200">
          {getCurrentIcon()}
          <span className="sr-only">Theme wisselen</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="backdrop-blur-md bg-white/90 dark:bg-surface/90 border border-white/20 dark:border-rule/20">
        <DropdownMenuItem 
          onClick={() => setTheme('light')}
          className="text-gray-700 dark:text-ink2 hover:bg-gray-100/50 dark:hover:bg-gray-700/50 hover:scale-105 transform transition-all duration-200"
        >
          <Sun className="mr-2 h-4 w-4" />
          <span>Licht</span>
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => setTheme('dark')}
          className="text-gray-700 dark:text-ink2 hover:bg-gray-100/50 dark:hover:bg-gray-700/50 hover:scale-105 transform transition-all duration-200"
        >
          <Moon className="mr-2 h-4 w-4" />
          <span>Donker</span>
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => setTheme('system')}
          className="text-gray-700 dark:text-ink2 hover:bg-gray-100/50 dark:hover:bg-gray-700/50 hover:scale-105 transform transition-all duration-200"
        >
          <Monitor className="mr-2 h-4 w-4" />
          <span>Systeem</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default ThemeSwitcher
