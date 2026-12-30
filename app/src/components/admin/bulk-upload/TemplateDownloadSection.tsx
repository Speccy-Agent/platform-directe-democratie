import React from 'react'
import { Button } from '@/components/ui/button'
import { Download } from 'lucide-react'
import * as XLSX from 'xlsx'

const TemplateDownloadSection: React.FC = () => {
  const downloadCSVTemplate = () => {
    const template = [
      'title,short_description,full_description,author,gemeente,category,type,status,submitter_name,council_member_name,party_name,video_url,deadline_date,submission_date,required_signatures',
      '"Meer groen in de wijk","Een voorstel om meer bomen en parken aan te leggen","Deze motie stelt voor om het aantal groene ruimtes in onze wijk te vergroten door het aanleggen van nieuwe parken en het planten van meer bomen langs de straten. Dit zal bijdragen aan een betere luchtkwaliteit en leefbaarheid.","Jan Jansen","Amsterdam","Openbare Ruimte & Groenbeheer","burgermotie","onbekend","Jan Jansen","","","","2024-12-31","2024-01-01","100"',
      '"Verkeersveiligheid centrum","Verbetering van de verkeersveiligheid","Uitgebreide maatregelen voor verkeersveiligheid in het centrum met extra zebrastrepen en verkeerslichten","Maria de Vries","Rotterdam","Verkeer & Vervoer","raadsmotie","aangenomen","Maria de Vries","Piet Hendriks","VVD","","2024-12-31","2024-01-01","50"',
      '"Digitalisering onderwijs","Meer tablets voor basisscholen","Plan om alle basisscholen in de gemeente uit te rusten met moderne tablets en interactieve whiteboards voor betere digitale geletterdheid","Kees Bakker","Utrecht","Onderwijs & Jeugd","burgerinitiatief","verworpen","Kees Bakker","","","","2024-12-31","2024-01-01","200"'
    ].join('\n')

    const blob = new Blob([template], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'moties_template.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const downloadExcelTemplate = () => {
    const headers = [
      'title', 'short_description', 'full_description', 'author', 'gemeente', 
      'category', 'type', 'status', 'submitter_name', 'council_member_name', 
      'party_name', 'video_url', 'deadline_date', 'submission_date', 'required_signatures'
    ]
    
    const sampleData = [
      [
        'Meer groen in de wijk',
        'Een voorstel om meer bomen en parken aan te leggen',
        'Deze motie stelt voor om het aantal groene ruimtes in onze wijk te vergroten door het aanleggen van nieuwe parken en het planten van meer bomen langs de straten. Dit zal bijdragen aan een betere luchtkwaliteit en leefbaarheid.',
        'Jan Jansen',
        'Amsterdam',
        'Openbare Ruimte & Groenbeheer',
        'burgermotie',
        'onbekend',
        'Jan Jansen',
        '',
        '',
        '',
        '2024-12-31',
        '2024-01-01',
        100
      ],
      [
        'Verkeersveiligheid centrum',
        'Verbetering van de verkeersveiligheid',
        'Uitgebreide maatregelen voor verkeersveiligheid in het centrum met extra zebrastrepen en verkeerslichten',
        'Maria de Vries',
        'Rotterdam',
        'Verkeer & Vervoer',
        'raadsmotie',
        'aangenomen',
        'Maria de Vries',
        'Piet Hendriks',
        'VVD',
        '',
        '2024-12-31',
        '2024-01-01',
        50
      ]
    ]
    
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Moties Template')
    XLSX.writeFile(wb, 'moties_template.xlsx')
  }

  return (
    <div className="space-y-4">
      <h3 className="font-medium">Templates</h3>
      <p className="text-sm text-muted-foreground mb-4">
        Download een template met voorbeelddata om te zien welke kolommen verwacht worden.
      </p>
      <div className="flex gap-2">
        <Button onClick={downloadCSVTemplate} variant="outline" className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          Download CSV Template
        </Button>
        <Button onClick={downloadExcelTemplate} variant="outline" className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          Download Excel Template
        </Button>
      </div>
    </div>
  )
}

export default TemplateDownloadSection