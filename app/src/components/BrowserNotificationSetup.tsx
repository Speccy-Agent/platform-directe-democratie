import React from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Bell, BellOff, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useBrowserNotifications } from '@/hooks/useBrowserNotifications'

export const BrowserNotificationSetup = () => {
  const { permission, isSupported, requestPermission } = useBrowserNotifications()

  if (!isSupported) {
    return (
      <Card className="border-orange-200 bg-orange-50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-orange-600" />
            <CardTitle className="text-orange-800">Browser Notificaties Niet Ondersteund</CardTitle>
          </div>
          <CardDescription className="text-orange-700">
            Je browser ondersteunt geen desktop notificaties.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (permission === 'denied') {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <BellOff className="w-5 h-5 text-red-600" />
            <CardTitle className="text-red-800">Browser Notificaties Geblokkeerd</CardTitle>
          </div>
          <CardDescription className="text-red-700">
            Je hebt browser notificaties geblokkeerd. Ga naar je browser instellingen om dit aan te
            passen. Tot dan komt een melding alleen per e-mail binnen.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (permission === 'granted') {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-600" />
            <CardTitle>Browser Notificaties Toegestaan</CardTitle>
          </div>
          <CardDescription>
            Je browser geeft toestemming voor desktop notificaties. Welke meldingen je op je desktop
            ziet, stel je hierboven per soort in met het schuifje bij Browser.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          <CardTitle>Browser Notificaties</CardTitle>
        </div>
        <CardDescription>
          Sta desktop notificaties toe om meldingen te zien terwijl je niet op de website bent. Daarna
          kies je hierboven per soort of je ze in de browser wilt ontvangen.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={requestPermission} className="w-full">
          <Bell className="w-4 h-4 mr-2" />
          Browser Notificaties Activeren
        </Button>
      </CardContent>
    </Card>
  )
}
