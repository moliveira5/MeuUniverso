import { useCallback, useState, useSyncExternalStore } from 'react'
import { drive, DriveError, isDemoDrive } from '../lib/drive'

/** Estado da conexão com o Google Drive. Conectar abre a janela do Google, por isso só a partir de um clique. */
export function useDrive() {
  const connected = useSyncExternalStore(drive.subscribe, drive.connected)
  const [error, setError] = useState('')
  const [connecting, setConnecting] = useState(false)

  const connect = useCallback(async () => {
    setError('')
    setConnecting(true)
    try {
      await drive.connect()
    } catch (e) {
      setError(e instanceof DriveError ? e.message : 'Não foi possível conectar ao Google Drive.')
    } finally {
      setConnecting(false)
    }
  }, [])

  return { connected, connecting, connect, error, demo: isDemoDrive }
}
