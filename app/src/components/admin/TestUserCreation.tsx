
import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { supabase, API_BASE } from '@/integrations/comotie-api/client'
import type { UserRole } from '@/lib/supabase'

const TestUserCreation = () => {
  const [loading, setLoading] = useState<string | null>(null)

  const testUsers = [
    {
      email: 'jan.burger@test.nl',
      password: 'testpass123',
      userData: {
        full_name: 'Jan de Vries',
        display_name: 'Jan de Vries',
        user_role: 'burger' as UserRole,
        gemeente: 'Amsterdam',
        phone_number: '+31612345678',
        terms_accepted: true,
        profile_completed: true
      },
      role: 'Burger'
    },
    {
      email: 'maria.raadslid@test.nl',
      password: 'testpass123',
      userData: {
        full_name: 'Maria van Dam',
        display_name: 'Maria van Dam',
        user_role: 'raadslid' as UserRole,
        gemeente: 'Amsterdam',
        party_name: 'VVD',
        phone_number: '+31612345679',
        terms_accepted: true,
        profile_completed: true
      },
      role: 'Raadslid'
    },
    {
      email: 'tom.moderator@test.nl',
      password: 'testpass123',
      userData: {
        full_name: 'Tom Moderator',
        display_name: 'Tom Moderator',
        user_role: 'moderator' as UserRole,
        gemeente: 'Amsterdam',
        phone_number: '+31612345680',
        terms_accepted: true,
        profile_completed: true
      },
      role: 'Moderator'
    },
    {
      email: 'lisa.griffier@test.nl',
      password: 'testpass123',
      userData: {
        full_name: 'Lisa Griffier',
        display_name: 'Lisa Griffier',
        user_role: 'griffier' as UserRole,
        gemeente: 'Amsterdam',
        phone_number: '+31612345681',
        terms_accepted: true,
        profile_completed: true
      },
      role: 'Griffier'
    }
  ]

  const createTestUser = async (userConfig: typeof testUsers[0]) => {
    setLoading(userConfig.email)
    
    try {
      console.log(`Creating test user: ${userConfig.email}`)
      
      // First check if user already exists by trying to sign in
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: userConfig.email,
        password: userConfig.password
      })
      
      if (!signInError) {
        console.log(`User ${userConfig.email} already exists`)
        toast.error(`Gebruiker ${userConfig.email} bestaat al`)
        // Sign out the test user we just signed in
        await supabase.auth.signOut()
        return
      }

      // Het account maken via de eigen API. Alleen een beheerder mag dit;
      // de gewone signup laat immers geen moderator of admin toe.
      const res = await fetch(`${API_BASE}/auth/admin/create-user`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userConfig.email,
          password: userConfig.password,
          ...userConfig.userData
        })
      })
      const body = await res.json().catch(() => ({}))

      if (!res.ok) {
        const message =
          body?.error?.message || 'Het aanmaken van het account is mislukt.'
        console.error('Error creating user:', message)
        toast.error(`Fout bij aanmaken gebruiker: ${message}`)
        return
      }

      console.log(`Successfully created user: ${userConfig.email}`)
      toast.success(`Testgebruiker ${userConfig.email} succesvol aangemaakt`)
    } catch (error: any) {
      console.error('Error in createTestUser:', error)
      toast.error(`Fout bij aanmaken testgebruiker: ${error.message}`)
    } finally {
      setLoading(null)
    }
  }

  const createAllTestUsers = async () => {
    for (const user of testUsers) {
      await createTestUser(user)
      // Small delay between creating users
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Test Gebruikers Aanmaken</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {testUsers.map((user) => (
            <div key={user.email} className="p-4 border rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline">{user.role}</Badge>
                <Button
                  size="sm"
                  onClick={() => createTestUser(user)}
                  disabled={loading === user.email}
                >
                  {loading === user.email ? 'Bezig...' : 'Aanmaken'}
                </Button>
              </div>
              <div className="text-sm">
                <p><strong>Email:</strong> {user.email}</p>
                <p><strong>Wachtwoord:</strong> {user.password}</p>
                <p><strong>Naam:</strong> {user.userData.display_name}</p>
                <p><strong>Gemeente:</strong> {user.userData.gemeente}</p>
              </div>
            </div>
          ))}
        </div>
        
        <div className="pt-4 border-t">
          <Button
            onClick={createAllTestUsers}
            disabled={loading !== null}
            className="w-full"
          >
            {loading ? 'Bezig...' : 'Alle Test Gebruikers Aanmaken'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default TestUserCreation
