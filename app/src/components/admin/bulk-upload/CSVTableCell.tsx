import React from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TableCell } from '@/components/ui/table'
import { POLICY_FIELDS } from '@/constants/policyFields'
import { MOTION_TYPES, ALL_STATUS_OPTIONS } from '@/utils/csvValidation'
import { useMunicipalities } from '@/hooks/useMunicipalities'

interface CSVTableCellProps {
  type: 'gemeente' | 'category' | 'type' | 'status'
  value: string
  onValueChange: (value: string) => void
}

const CSVTableCell: React.FC<CSVTableCellProps> = ({ type, value, onValueChange }) => {
  const { municipalities } = useMunicipalities()

  const renderCell = () => {
    switch (type) {
      case 'gemeente':
        return (
          <Select value={value} onValueChange={onValueChange}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Selecteer gemeente" />
            </SelectTrigger>
            <SelectContent>
              {municipalities.map(municipality => (
                <SelectItem key={municipality.name} value={municipality.name}>
                  {municipality.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )

      case 'category':
        return (
          <Select value={value} onValueChange={onValueChange}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Selecteer categorie" />
            </SelectTrigger>
            <SelectContent>
              {POLICY_FIELDS.map(field => (
                <SelectItem key={field} value={field}>
                  {field.length > 25 ? field.substring(0, 22) + '...' : field}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )

      case 'type':
        return (
          <Select value={value} onValueChange={onValueChange}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Selecteer type" />
            </SelectTrigger>
            <SelectContent>
              {MOTION_TYPES.map(type => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )

      case 'status':
        return (
          <Select value={value || ''} onValueChange={onValueChange}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {ALL_STATUS_OPTIONS.map(status => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )

      default:
        return null
    }
  }

  return <TableCell>{renderCell()}</TableCell>
}

export default CSVTableCell