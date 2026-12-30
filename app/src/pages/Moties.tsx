
import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import SEO from '@/components/SEO'
import { useAuth } from '@/contexts/AuthContext'
import { useMotions } from '@/hooks/useMotions'
import MotiesGrid from '@/components/MotiesGrid'
import MotiesHeader from '@/components/MotiesHeader'
import MotiesFilters from '@/components/MotiesFilters'
import CompactMotiesFilters from '@/components/CompactMotiesFilters'
import { Button } from '@/components/ui/button'
import {
  buildStatusOptions,
  buildTypeOptions,
  FILTER_ALL,
  matchesFilter,
  motionTypeLabel,
  normaliseValue,
} from '@/constants/motionFilters'
import { motieDatum } from '@/lib/utils'
import { brand } from '@/config/branding'

const Moties = () => {
  const { user, userGemeente, isAdmin, userRole, canCommentOrSubmitMotion } = useAuth()
  // Alleen gebruikers die een motie mogen indienen zien de knop.
  const kanMotiePlaatsen =
    canCommentOrSubmitMotion() || isAdmin || userRole === 'moderator'
  const [filters, setFilters] = useState({
    searchTerm: '',
    sortBy: 'created_at',
    typeFilter: 'all',
    policyFieldFilter: 'all',
    statusFilter: 'all'
  })
  const [viewMode, setViewMode] = useState<'grid' | 'compact'>('grid')
  const [showFilters, setShowFilters] = useState(false)

  const {
    data: motions = [],
    isLoading,
    error,
    refetch
  } = useMotions()

  const handleFiltersChange = (newFilters: typeof filters) => {
    setFilters(newFilters)
  }

  // De filteropties komen uit de data zelf. Zo toont de lijst precies de
  // waarden die de database kent: "Motie" en "Amendement" uit het archief,
  // en de types die burgers zelf hebben ingediend.
  const typeOptions = React.useMemo(() => buildTypeOptions(motions), [motions])
  const statusOptions = React.useMemo(() => buildStatusOptions(motions), [motions])

  // Apply filters to motions
  const filteredMotions = React.useMemo(() => {
    let filtered = motions

    // Filter by search term
    if (filters.searchTerm) {
      const searchLower = filters.searchTerm.toLowerCase()
      filtered = filtered.filter(motion => 
        motion.title.toLowerCase().includes(searchLower) ||
        motion.short_description.toLowerCase().includes(searchLower) ||
        motion.category.toLowerCase().includes(searchLower)
      )
    }

    // Filter by type. Het archief schrijft "Motie" met een hoofdletter en
    // de app schrijft "burgermotie"; de vergelijking is daarom
    // hoofdletterongevoelig.
    if (filters.typeFilter && filters.typeFilter !== FILTER_ALL) {
      filtered = filtered.filter(motion => matchesFilter(motion.type, filters.typeFilter))
    }

    // Filter by policy field. Een motie kan op meerdere beleidsvelden
    // staan, dus we kijken naar het hoofdbeleidsveld en de volledige lijst.
    if (filters.policyFieldFilter && filters.policyFieldFilter !== FILTER_ALL) {
      const gezocht = normaliseValue(filters.policyFieldFilter)
      filtered = filtered.filter(motion => {
        if (normaliseValue(motion.category) === gezocht) return true
        if (!motion.policy_fields) return false
        try {
          const velden: string[] = JSON.parse(motion.policy_fields)
          return velden.some((veld) => normaliseValue(veld) === gezocht)
        } catch {
          return false
        }
      })
    }

    // Filter by status
    if (filters.statusFilter && filters.statusFilter !== FILTER_ALL) {
      filtered = filtered.filter(motion => matchesFilter(motion.status, filters.statusFilter))
    }

    // Apply sorting
    const sorted = [...filtered]
    switch (filters.sortBy) {
      case 'Nieuwste eerst':
        // De indieningsdatum is de datum die de gebruiker ziet. Sorteren op
        // created_at werkte niet: die is voor alle geimporteerde moties gelijk.
        sorted.sort((a, b) => motieDatum(b).localeCompare(motieDatum(a)))
        break
      case 'Meeste stemmen':
        // For now, sort by participant_count as proxy - later we can use real vote stats
        sorted.sort((a, b) => (b.participant_count || 0) - (a.participant_count || 0))
        break
      case 'Deadline':
        sorted.sort((a, b) => (a.days_remaining || 999) - (b.days_remaining || 999))
        break
      case 'Reacties':
        sorted.sort((a, b) => (b.reaction_count || 0) - (a.reaction_count || 0))
        break
      default:
        // Keep original order
        break
    }

    return sorted
  }, [motions, filters])

  if (error) {
    return (
      <div className="min-h-screen bg-paper p-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center py-12">
            <p className="mb-4 text-ink2">Er is een fout opgetreden bij het laden van de moties.</p>
            <button
              onClick={() => refetch()}
              className="rounded-full bg-petrol-fill px-4 py-2 font-semibold text-white hover:bg-petrol-fill-hover"
            >
              Probeer opnieuw
            </button>
          </div>
        </div>
      </div>
    )
  }

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "Moties Overzicht",
    "description": "Bekijk alle actuele moties en burgerinitiatieven in Nederlandse gemeenten",
    "url": `${brand.publicUrl}/moties`,
    "mainEntity": {
      "@type": "ItemList",
      "numberOfItems": filteredMotions.length,
      "itemListElement": filteredMotions.slice(0, 10).map((motion, index) => ({
        "@type": "GovernmentService",
        "position": index + 1,
        "name": motion.title,
        "description": motion.short_description,
        "url": `${brand.publicUrl}/motie/${motion.slug}`,
        "serviceType": motionTypeLabel(motion.type)
      }))
    }
  };

  return (
    <div className="min-h-screen bg-paper">
      <SEO 
        title={`Moties Overzicht - ${filteredMotions.length} Actuele Moties | ${brand.name}`}
        description="Bekijk alle actuele moties en burgerinitiatieven in Nederlandse gemeenten. Stem, bespreek en participeer in de lokale democratie."
        keywords="moties overzicht, burgerinitiatieven, gemeente moties, lokale democratie, stemmen, participatie"
        url="/moties"
        structuredData={structuredData}
      />
      <MotiesHeader>
        {kanMotiePlaatsen && (
          <Button asChild className="mt-6">
            <Link to="/motie-indienen">
              <Plus className="h-4 w-4" />
              Plaats motie
            </Link>
          </Button>
        )}
      </MotiesHeader>

      <div className="mx-auto max-w-[1240px] px-6 py-8">
        {showFilters && (
          <div className="mb-6">
            <MotiesFilters
              searchTerm={filters.searchTerm}
              setSearchTerm={(term) => setFilters(prev => ({ ...prev, searchTerm: term }))}
              sortBy={filters.sortBy}
              setSortBy={(sort) => setFilters(prev => ({ ...prev, sortBy: sort }))}
              typeFilter={filters.typeFilter}
              setTypeFilter={(type) => setFilters(prev => ({ ...prev, typeFilter: type }))}
              policyFieldFilter={filters.policyFieldFilter}
              setPolicyFieldFilter={(field) => setFilters(prev => ({ ...prev, policyFieldFilter: field }))}
              statusFilter={filters.statusFilter}
              setStatusFilter={(status) => setFilters(prev => ({ ...prev, statusFilter: status }))}
              typeOptions={typeOptions}
              statusOptions={statusOptions}
            />
          </div>
        )}

        <div className="mb-4">
          <CompactMotiesFilters
            searchTerm={filters.searchTerm}
            setSearchTerm={(term) => setFilters(prev => ({ ...prev, searchTerm: term }))}
            sortBy={filters.sortBy}
            setSortBy={(sort) => setFilters(prev => ({ ...prev, sortBy: sort }))}
            typeFilter={filters.typeFilter}
            setTypeFilter={(type) => setFilters(prev => ({ ...prev, typeFilter: type }))}
            policyFieldFilter={filters.policyFieldFilter}
            setPolicyFieldFilter={(field) => setFilters(prev => ({ ...prev, policyFieldFilter: field }))}
            statusFilter={filters.statusFilter}
            setStatusFilter={(status) => setFilters(prev => ({ ...prev, statusFilter: status }))}
            typeOptions={typeOptions}
            statusOptions={statusOptions}
          />
        </div>

        <MotiesGrid
          motions={filteredMotions}
          loading={isLoading}
          viewMode={viewMode}
        />
      </div>
    </div>
  )
}

export default Moties
