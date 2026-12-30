
import React from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Navigation } from '@/components/Navigation'
import { Footer } from '@/components/Footer'
import AdminUserManagement from '@/components/admin/AdminUserManagement'
import AdminMotionManagement from '@/components/admin/AdminMotionManagement'
import SiteImageManager from '@/components/admin/SiteImageManager'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Users, FileText, Image } from 'lucide-react'

const Admin = () => {
  const { user, isAdmin } = useAuth()

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Je moet ingelogd zijn</h1>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Geen toegang</h1>
        <p>Je hebt admin rechten nodig om deze pagina te bekijken.</p>
      </div>
    )
  }

  return (
    <main className="max-w-full mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Admin Dashboard</h1>
        <p className="text-muted-foreground">Beheer gebruikers en moties</p>
      </div>

      <Tabs defaultValue="motions" className="space-y-6">
        <TabsList>
          <TabsTrigger value="motions" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Moties
          </TabsTrigger>
          <TabsTrigger value="users" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            Gebruikers
          </TabsTrigger>
          <TabsTrigger value="images" className="flex items-center gap-2">
            <Image className="w-4 h-4" />
            Website Afbeeldingen
          </TabsTrigger>
        </TabsList>

        <TabsContent value="motions">
          <AdminMotionManagement />
        </TabsContent>

        <TabsContent value="users">
          <AdminUserManagement />
        </TabsContent>

        <TabsContent value="images">
          <SiteImageManager />
        </TabsContent>
      </Tabs>
    </main>
  )
}

export default Admin
