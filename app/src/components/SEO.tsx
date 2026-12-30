import React from 'react'
import { Helmet } from 'react-helmet-async'
import { brand } from '@/config/branding'

// De canonieke host van de site. Vast, niet uit window.location: anders
// krijgt de www.-variant een canonical naar zichzelf en de kale host naar
// zichzelf, en ziet een zoekmachine twee versies van dezelfde pagina.
const SITE_URL = brand.publicUrl

interface SEOProps {
  title?: string
  description?: string
  keywords?: string
  image?: string
  url?: string
  type?: 'website' | 'article'
  author?: string
  publishedTime?: string
  modifiedTime?: string
  section?: string
  structuredData?: object
}

const SEO: React.FC<SEOProps> = ({
  title = `${brand.name} - Lokale Democratie Platform`,
  description = 'Participeer in de lokale democratie. Bekijk, bespreek en stem op moties in jouw gemeente. Dien burgerinitiatieven in en maak je stem hoorbaar.',
  keywords = 'lokale democratie, gemeente, moties, burgerinitiatieven, participatie, stemmen, raad, politiek',
  image = '/comotie-logo.png',
  url,
  type = 'website',
  author,
  publishedTime,
  modifiedTime,
  section,
  structuredData
}) => {
  const siteUrl = SITE_URL
  const fullUrl = url ? `${siteUrl}${url}` : siteUrl
  const fullImageUrl = image?.startsWith('http') ? image : `${siteUrl}${image}`

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <link rel="canonical" href={fullUrl} />
      
      {/* Open Graph Meta Tags */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={fullImageUrl} />
      <meta property="og:url" content={fullUrl} />
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={brand.name} />
      <meta property="og:locale" content="nl_NL" />
      
      {/* Twitter Card Meta Tags */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={fullImageUrl} />
      <meta name="twitter:site" content={brand.twitter} />
      
      {/* Article specific meta tags */}
      {type === 'article' && author && (
        <>
          <meta property="article:author" content={author} />
          {publishedTime && <meta property="article:published_time" content={publishedTime} />}
          {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}
          {section && <meta property="article:section" content={section} />}
        </>
      )}
      
      {/* Structured Data */}
      {structuredData && (
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      )}
    </Helmet>
  )
}

export default SEO