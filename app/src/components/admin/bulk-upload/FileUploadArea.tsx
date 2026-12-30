import React from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload } from 'lucide-react'

interface FileUploadAreaProps {
  onFileUpload: (file: File) => void
}

const FileUploadArea: React.FC<FileUploadAreaProps> = ({ onFileUpload }) => {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles: File[]) => {
      const file = acceptedFiles[0]
      if (file) {
        onFileUpload(file)
      }
    },
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.csv', '.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
    },
    multiple: false
  })

  return (
    <div
      {...getRootProps()}
      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
        isDragActive ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'
      }`}
    >
      <input {...getInputProps()} />
      <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
      {isDragActive ? (
        <p>Sleep je CSV bestand hier...</p>
      ) : (
        <div>
          <p className="mb-2">Sleep een CSV of Excel bestand hier, of klik om te selecteren</p>
          <p className="text-sm text-muted-foreground">Accepteert .csv, .xls en .xlsx bestanden</p>
        </div>
      )}
    </div>
  )
}

export default FileUploadArea