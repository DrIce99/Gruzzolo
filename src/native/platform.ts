import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

export const isNative = Capacitor.isNativePlatform()

/**
 * Salva il CSV. Su Android lo scrive nella cache dell'app e apre il foglio di condivisione
 * (Salva su Drive, File, invia per email…). Nel browser lo scarica.
 */
export async function saveCsv(fileName: string, content: string): Promise<'shared' | 'downloaded'> {
  if (isNative) {
    const res = await Filesystem.writeFile({
      path: fileName, data: content, directory: Directory.Cache, encoding: Encoding.UTF8,
    })
    await Share.share({ title: fileName, files: [res.uri], dialogTitle: 'Esporta CSV' })
    return 'shared'
  }
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}

/** Plugin nativo scritto in MainActivity (android/…/OpenedFilePlugin.java): "Apri con Gruzzolo". */
interface OpenedFilePlugin {
  consume(): Promise<{ text?: string; name?: string }>
  addListener(event: 'fileOpened', cb: () => void): Promise<PluginListenerHandle>
}
const OpenedFile = registerPlugin<OpenedFilePlugin>('OpenedFile')

/** Chiama onText per il file con cui l'app è stata aperta, ora e ad ogni nuovo "Apri con". */
export function listenOpenedFiles(onText: (text: string, name?: string) => void): () => void {
  if (!isNative || !Capacitor.isPluginAvailable('OpenedFile')) return () => {}
  const check = () => OpenedFile.consume().then((r) => { if (r.text) onText(r.text, r.name) }).catch(() => {})
  check()
  const h = OpenedFile.addListener('fileOpened', check)
  return () => { h.then((x) => x.remove()) }
}
