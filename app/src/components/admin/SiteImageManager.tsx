import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Upload, Trash2, Check, Eye } from 'lucide-react';
import { useSiteImages } from '@/hooks/useSiteImages';
import { toast } from 'sonner';

const SiteImageManager = () => {
  const { images, loading, uploading, uploadImage, setActiveImage, deleteImage } = useSiteImages();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [imageType, setImageType] = useState<'homepage_hero' | 'auth_background'>('homepage_hero');

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Check file type
      if (!file.type.includes('image/')) {
        toast.error('Selecteer alleen afbeeldingsbestanden');
        return;
      }
      
      // Check file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Bestand is te groot (max 5MB)');
        return;
      }

      // Check file format
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        toast.error('Alleen JPG en WebP bestanden zijn toegestaan');
        return;
      }

      setSelectedFile(file);
      if (!displayName) {
        setDisplayName(file.name.split('.')[0]);
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !displayName.trim()) {
      toast.error('Selecteer een bestand en voer een naam in');
      return;
    }

    try {
      await uploadImage(selectedFile, displayName.trim(), imageType);
      setSelectedFile(null);
      setDisplayName('');
      
      // Reset file input
      const fileInput = document.getElementById('image-upload') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } catch (error) {
      // Error is already handled in the hook
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Onbekend';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  };

  const getImageTypeLabel = (type: string) => {
    return type === 'homepage_hero' ? 'Homepage Hero' : 'Inlog Achtergrond';
  };

  const filteredImages = (type: 'homepage_hero' | 'auth_background') => {
    return images.filter(img => img.image_type === type);
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Website Afbeeldingen</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Website Afbeeldingen Beheer
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Upload Section */}
        <div className="border border-dashed border-gray-300 rounded-lg p-6 space-y-4">
          <h3 className="text-lg font-semibold">Nieuwe Afbeelding Uploaden</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="image-upload">Selecteer Afbeelding (.jpg, .webp)</Label>
              <Input
                id="image-upload"
                type="file"
                accept="image/jpeg,image/jpg,image/webp"
                onChange={handleFileSelect}
                disabled={uploading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="display-name">Weergavenaam</Label>
              <Input
                id="display-name"
                placeholder="Bijv. Homepage achtergrond"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={uploading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Afbeelding Type</Label>
            <Select 
              value={imageType} 
              onValueChange={(value: 'homepage_hero' | 'auth_background') => setImageType(value)}
              disabled={uploading}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="homepage_hero">Homepage Hero Achtergrond</SelectItem>
                <SelectItem value="auth_background">Inlog Pagina Achtergrond</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {selectedFile && (
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-sm text-gray-600">
                Geselecteerd: {selectedFile.name} ({formatFileSize(selectedFile.size)})
              </p>
            </div>
          )}

          <Button 
            onClick={handleUpload} 
            disabled={!selectedFile || !displayName.trim() || uploading}
            className="w-full"
          >
            {uploading ? 'Uploaden...' : 'Afbeelding Uploaden'}
          </Button>
        </div>

        {/* Images List */}
        <Tabs defaultValue="homepage_hero" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="homepage_hero">Homepage Hero ({filteredImages('homepage_hero').length})</TabsTrigger>
            <TabsTrigger value="auth_background">Inlog Achtergrond ({filteredImages('auth_background').length})</TabsTrigger>
          </TabsList>

          <TabsContent value="homepage_hero" className="space-y-4">
            <h3 className="text-lg font-semibold">Homepage Hero Afbeeldingen</h3>
            {filteredImages('homepage_hero').length === 0 ? (
              <p className="text-gray-500 text-center py-8">Geen homepage hero afbeeldingen gevonden</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredImages('homepage_hero').map((image) => (
                  <Card key={image.id} className={`relative ${image.is_active ? 'ring-2 ring-green-500' : ''}`}>
                    <div className="aspect-video relative overflow-hidden rounded-t-lg">
                      <img 
                        src={image.file_path} 
                        alt={image.display_name}
                        className="w-full h-full object-cover"
                      />
                      {image.is_active && (
                        <Badge className="absolute top-2 right-2 bg-green-500">
                          <Check className="w-3 h-3 mr-1" />
                          Actief
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-4 space-y-2">
                      <h4 className="font-medium truncate">{image.display_name}</h4>
                      <p className="text-sm text-gray-500">{formatFileSize(image.file_size)}</p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={image.is_active ? "secondary" : "default"}
                          onClick={() => setActiveImage(image.id, image.image_type)}
                          disabled={image.is_active}
                          className="flex-1"
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          {image.is_active ? 'Actief' : 'Activeren'}
                        </Button>
                        
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="destructive">
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Afbeelding verwijderen</AlertDialogTitle>
                              <AlertDialogDescription>
                                Weet je zeker dat je "{image.display_name}" wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Annuleren</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteImage(image.id, image.file_path)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Verwijderen
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="auth_background" className="space-y-4">
            <h3 className="text-lg font-semibold">Inlog Achtergrond Afbeeldingen</h3>
            {filteredImages('auth_background').length === 0 ? (
              <p className="text-gray-500 text-center py-8">Geen inlog achtergrond afbeeldingen gevonden</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredImages('auth_background').map((image) => (
                  <Card key={image.id} className={`relative ${image.is_active ? 'ring-2 ring-green-500' : ''}`}>
                    <div className="aspect-video relative overflow-hidden rounded-t-lg">
                      <img 
                        src={image.file_path} 
                        alt={image.display_name}
                        className="w-full h-full object-cover"
                      />
                      {image.is_active && (
                        <Badge className="absolute top-2 right-2 bg-green-500">
                          <Check className="w-3 h-3 mr-1" />
                          Actief
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-4 space-y-2">
                      <h4 className="font-medium truncate">{image.display_name}</h4>
                      <p className="text-sm text-gray-500">{formatFileSize(image.file_size)}</p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={image.is_active ? "secondary" : "default"}
                          onClick={() => setActiveImage(image.id, image.image_type)}
                          disabled={image.is_active}
                          className="flex-1"
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          {image.is_active ? 'Actief' : 'Activeren'}
                        </Button>
                        
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="destructive">
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Afbeelding verwijderen</AlertDialogTitle>
                              <AlertDialogDescription>
                                Weet je zeker dat je "{image.display_name}" wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Annuleren</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteImage(image.id, image.file_path)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Verwijderen
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default SiteImageManager;