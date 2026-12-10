import { useEffect, useState } from 'react'
import './App.css'

type Stage = { id: number; label: string; color: string; count?: number }
type Client = { id: number; nom: string; code: string | null; contact?: string | null; documents?: number; inProgress?: number; _count?: { contrats: number } }
type Contract = { id: number; police: string | null; nature: string; lieu: string | null; compagnie: { nom: string }; documents: DocumentItem[] }
type DocumentItem = { id: number; type: string; nature: string; numero: string | null; etapeId: number; stageName?: string; stage?: Stage; dateEffet: string | null; dateEtape: string | null; remarque: string | null; contrat: { police: string | null; nature: string; lieu?: string | null; assure: Client; compagnie: { nom: string } } }
type DocumentForm = { dateEtape: string; etapeId: number; nomAssure: string; codeAssure: string; police: string; naturePolice: string; compagnie: string; dateEffet: string; type: 'CONTRAT' | 'AVENANT'; natureDocument: string; numero: string; lieu: string; remarque: string }
type References = { risks: { libelle: string }[]; naturesAvenant: { libelle: string }[]; companies: { nom: string }[]; stages: Stage[]; locations: string[] }

const defaultStages: Stage[] = [
  { id: 0, label: 'Demande envoyée à la compagnie', color: '#c9822b' }, { id: 1, label: 'En vérification chez nous', color: '#c9822b' }, { id: 2, label: 'Retourné à la compagnie pour rectification', color: '#b23a48' }, { id: 3, label: 'Chez le client pour signature', color: '#3b78b5' }, { id: 4, label: 'Chez la compagnie pour signature', color: '#3b78b5' }, { id: 5, label: 'Signé, retourné à la compagnie', color: '#2f8f6b' }, { id: 6, label: 'Signé, retourné au client', color: '#2f8f6b' },
]
const today = () => new Date().toISOString().slice(0, 10)
const emptyDocument = (client?: Client, contract?: Contract): DocumentForm => ({ dateEtape: today(), etapeId: 0, nomAssure: client?.nom || '', codeAssure: client?.code || '', police: contract?.police || '', naturePolice: contract?.nature || '', compagnie: contract?.compagnie.nom || '', dateEffet: '', type: 'AVENANT', natureDocument: '', numero: '', lieu: contract?.lieu || 'LOCAL', remarque: '' })

function DocumentModal({ initial, references, onClose, onSaved, mode = 'add' }: { initial: DocumentForm; references: References; onClose: () => void; onSaved: (form: DocumentForm) => Promise<void>; mode?: 'add' | 'edit' }) {
  const [form, setForm] = useState(initial)
  const set = (key: keyof DocumentForm, value: string | number) => setForm((current) => ({ ...current, [key]: value }))
  const stages = references.stages.length ? references.stages : defaultStages
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.nomAssure.trim() || !form.naturePolice || !form.compagnie) return
    if (form.type === 'AVENANT' && !form.natureDocument) return
    await onSaved(form)
  }
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="modal document-modal" role="dialog" aria-modal="true" aria-labelledby="document-modal-title">
        <div className="modal-heading">
          <h2 id="document-modal-title">{mode === 'edit' ? 'Modifier le document' : 'Ajouter un document'}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        <form onSubmit={save}>
          <label>
            <span>Type de document <b className="required-mark">*</b></span>
            <select required value={form.type} onChange={(event) => set('type', event.target.value)}>
              <option value="CONTRAT">Contrat</option>
              <option value="AVENANT">Avenant</option>
            </select>
          </label>
          <div className="modal-grid">
            <label><span>Date de l’étape</span><input type="date" value={form.dateEtape} onChange={(event) => set('dateEtape', event.target.value)} /></label>
            <label><span>Étape <b className="required-mark">*</b></span><select required value={form.etapeId} onChange={(event) => set('etapeId', Number(event.target.value))}>{stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}</select></label>
            <label className="full-field"><span>Assuré <b className="required-mark">*</b></span><input required value={form.nomAssure} readOnly={Boolean(initial.nomAssure)} onChange={(event) => set('nomAssure', event.target.value)} /></label>
            <label><span>Code assuré</span><input value={form.codeAssure} readOnly={Boolean(initial.codeAssure)} onChange={(event) => set('codeAssure', event.target.value)} /></label>
            <label><span>N° de police</span><input value={form.police} onChange={(event) => set('police', event.target.value)} /></label>
            <label><span>Nature police <b className="required-mark">*</b></span><select required value={form.naturePolice} onChange={(event) => set('naturePolice', event.target.value)}><option value="">Sélectionner...</option>{references.risks.map((risk) => <option key={risk.libelle}>{risk.libelle}</option>)}</select></label>
            <label><span>Compagnie <b className="required-mark">*</b></span><select required value={form.compagnie} onChange={(event) => set('compagnie', event.target.value)}><option value="">Sélectionner...</option>{references.companies.map((company) => <option key={company.nom}>{company.nom}</option>)}</select></label>
            <label><span>Date d’effet</span><input type="date" value={form.dateEffet} onChange={(event) => set('dateEffet', event.target.value)} /></label>
            {form.type === 'AVENANT' && <label><span>Nature de l’avenant <b className="required-mark">*</b></span><select required value={form.natureDocument} onChange={(event) => set('natureDocument', event.target.value)}><option value="">Sélectionner...</option>{references.naturesAvenant.map((nature) => <option key={nature.libelle}>{nature.libelle}</option>)}</select></label>}
            <label><span>N° avenant</span><input value={form.numero} onChange={(event) => set('numero', event.target.value)} /></label>
            <label><span>Fronté / Local</span><select value={form.lieu} onChange={(event) => set('lieu', event.target.value)}>{references.locations.map((location) => <option key={location}>{location}</option>)}</select></label>
            <label className="full-field"><span>Remarque chargé</span><textarea rows={3} value={form.remarque} onChange={(event) => set('remarque', event.target.value)} /></label>
          </div>
          <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Annuler</button><button type="submit" className="primary-button">Enregistrer</button></div>
        </form>
      </div>
    </div>
  )
}

function ClientModal({ client, onClose, onSaved }: { client: Client | null; onClose: () => void; onSaved: (data: { nom: string; code: string; contact: string }) => Promise<void> }) {
  const [form, setForm] = useState({ nom: client?.nom || '', code: client?.code || '', contact: client?.contact || '' })
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><div className="modal" role="dialog" aria-modal="true"><div className="modal-heading"><h2>{client ? 'Modifier le client' : 'Nouveau client'}</h2><button type="button" className="modal-close" onClick={onClose}>×</button></div><form onSubmit={async (event) => { event.preventDefault(); await onSaved(form) }}><label>Nom de l’assuré<input autoFocus required value={form.nom} onChange={(event) => setForm({ ...form, nom: event.target.value })} /></label><div className="modal-grid"><label>Code assuré<input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></label><label>Contact<input value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} /></label></div><div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Annuler</button><button type="submit" className="primary-button">Enregistrer</button></div></form></div></div>
}

function useReferences() {
  const [references, setReferences] = useState<References>({ risks: [], naturesAvenant: [], companies: [], stages: defaultStages, locations: ['LOCAL', 'FRONTE'] })
  useEffect(() => { fetch('/api/references').then((response) => response.json()).then(setReferences) }, [])
  return references
}

function ClientsView({ onOpen }: { onOpen: (id: number) => void }) {
  const [clients, setClients] = useState<Client[]>([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [modal, setModal] = useState<Client | false | null>(null)
  const load = () => {
    const params = new URLSearchParams({ search, page: String(page), pageSize: String(pageSize) })
    fetch(`/api/clients?${params.toString()}`).then((r) => r.json()).then((data) => {
      setClients(data.items || [])
      setTotal(data.total || 0)
      setPages(data.pages || 1)
    })
  }
  useEffect(() => { load() }, [search, page, pageSize])
  const save = async (data: { nom: string; code: string; contact: string }) => { const client = modal === null || modal === false ? null : modal; await fetch(client ? `/api/clients/${client.id}` : '/api/clients', { method: client ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); setModal(null); load() }
  const remove = async (id: number) => { if (window.confirm('Supprimer ce client et tous ses documents ?')) { await fetch(`/api/clients/${id}`, { method: 'DELETE' }); load() } }
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  return <section className="clients-view"><div className="clients-toolbar"><div><h2>Clients</h2><p className="muted">Portefeuille d’assurés</p></div><button className="primary-button" onClick={() => setModal(false)}>Nouveau client</button></div><div className="panel client-list-panel"><label className="client-search"><span>⌕</span><input placeholder="Rechercher un client ou un code..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></label><div className="table-wrap"><table><thead><tr><th>CLIENT</th><th>CODE</th><th>CONTRATS</th><th>DOCUMENTS</th><th>EN COURS</th><th>ACTIONS</th></tr></thead><tbody>{clients.map((client) => <tr key={client.id}><td><button className="client-link" onClick={() => onOpen(client.id)}>{client.nom}</button></td><td>{client.code || '—'}</td><td>{client._count?.contrats || 0}</td><td>{client.documents || 0}</td><td>{client.inProgress || 0}</td><td className="actions"><button className="table-button" onClick={() => setModal(client)}>Modifier</button><button className="table-button danger" onClick={() => remove(client.id)}>Supprimer</button></td></tr>)}</tbody></table></div><div className="pagination-bar"><span>{total === 0 ? '0 client' : `${start} à ${end} sur ${total} clients`}</span><label>Par page<select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1) }}><option>10</option><option>25</option><option>50</option><option>100</option></select></label><div className="pagination-controls"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Précédente</button>{Array.from({ length: pages }, (_, index) => index + 1).filter((number) => number === 1 || number === pages || Math.abs(number - page) <= 2).map((number) => <button key={number} className={number === page ? 'active' : ''} onClick={() => setPage(number)}>{number}</button>)}<button disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivante ›</button></div></div></div>{modal !== null && <ClientModal client={modal || null} onClose={() => setModal(null)} onSaved={save} />}</section>
}

function ClientDetailView({ id, onBack }: { id: number; onBack: () => void }) {
  const references = useReferences(); const [client, setClient] = useState<(Client & { contrats: Contract[] }) | null>(null); const [modal, setModal] = useState<Contract | true | null>(null)
  const load = () => fetch(`/api/clients/${id}`).then((r) => r.json()).then(setClient)
  useEffect(() => { load() }, [id])
  if (!client) return <p className="muted">Chargement du client...</p>
  const documents = client.contrats.flatMap((contract) => contract.documents)
  const save = async (form: DocumentForm) => { await fetch('/api/documents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, assureId: id, etapeId: Number(form.etapeId), nomAssure: client.nom, codeAssure: client.code }) }); setModal(null); load() }
  const updateStage = async (documentId: number, etapeId: number) => { await fetch(`/api/documents/${documentId}/stage`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ etapeId }) }); load() }
  const remove = async (documentId: number) => { if (window.confirm('Supprimer ce document ?')) { await fetch(`/api/documents/${documentId}`, { method: 'DELETE' }); load() } }
  return <section className="client-detail"><button className="breadcrumb" onClick={onBack}>Clients › {client.nom}</button><article className="client-hero"><div className="client-avatar">{client.nom.slice(0, 2).toUpperCase()}</div><div className="client-heading"><h2>{client.nom}</h2><p>Code assuré {client.code || '—'}{client.contact ? ` · ${client.contact}` : ''}</p></div><div className="hero-stat"><strong>{client.contrats.length}</strong><span>contrats</span></div><div className="hero-stat"><strong>{documents.length}</strong><span>documents</span></div><div className="hero-stat"><strong>{documents.filter((document) => document.etapeId < 5).length}</strong><span>en cours</span></div><button className="outline-button" onClick={() => setModal(true)}>Ajouter un document</button></article>{client.contrats.map((contract) => <article className="contract-card" key={contract.id}><div className="contract-heading"><div><h3>{contract.nature} <small>{contract.police || 'Police non renseignée'}</small></h3><p>{contract.compagnie.nom} · {contract.lieu || 'LOCAL'}</p></div><button className="outline-button" onClick={() => setModal(contract)}>Ajouter un document</button></div><div className="document-table"><div className="document-head"><span>TYPE</span><span>OBJET</span><span>EFFET</span><span>ÉTAPE</span><span>REMARQUE</span><span /></div>{contract.documents.map((document) => <div className="document-row" key={document.id}><span><b className={`tag ${document.type === 'AVENANT' ? 'amendment' : 'contract'}`}>{document.type === 'AVENANT' ? 'Avenant' : 'Contrat'}</b></span><span>{document.nature}{document.numero ? ` n° ${document.numero}` : ''}</span><span>{document.dateEffet ? document.dateEffet.slice(0, 10).split('-').reverse().join('/') : '—'}</span><span className="stage-control"><select value={document.etapeId} onChange={(event) => updateStage(document.id, Number(event.target.value))}>{(references.stages.length ? references.stages : defaultStages).map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}</select><button title="Supprimer" onClick={() => remove(document.id)}>⌫</button></span><span className="remark">{document.remarque || '—'}</span><span /></div>)}</div></article>)}{modal !== null && <DocumentModal references={references} initial={emptyDocument(client, modal === true ? undefined : modal)} onClose={() => setModal(null)} onSaved={save} />}</section>
}

export function DocumentsView() {
  const references = useReferences(); const [documents, setDocuments] = useState<DocumentItem[]>([]); const [modal, setModal] = useState(false)
  useEffect(() => { fetch('/api/documents?limit=200').then((r) => r.json()).then(setDocuments) }, [])
  const save = async (form: DocumentForm) => { await fetch('/api/documents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, etapeId: Number(form.etapeId) }) }); setModal(false); fetch('/api/documents?limit=200').then((r) => r.json()).then(setDocuments) }
  return <section className="crud-layout document-crud"><article className="panel"><div className="panel-heading"><div><h2>Documents</h2><p className="muted">Contrats et avenants</p></div><button className="primary-button" onClick={() => setModal(true)}>Ajouter un document</button></div><div className="table-wrap"><table><thead><tr><th>ASSURÉ</th><th>POLICE</th><th>COMPAGNIE</th><th>TYPE</th><th>ÉTAPE</th></tr></thead><tbody>{documents.map((document) => <tr key={document.id}><td><strong>{document.contrat.assure.nom}</strong></td><td>{document.contrat.police || '—'}</td><td>{document.contrat.compagnie.nom}</td><td><span className={`tag ${document.type === 'AVENANT' ? 'amendment' : 'contract'}`}>{document.type}</span></td><td>{document.stageName || document.stage?.label || (references.stages.length ? references.stages : defaultStages)[document.etapeId]?.label || 'Étape non renseignée'}</td></tr>)}</tbody></table></div></article>{modal && <DocumentModal references={references} initial={emptyDocument()} onClose={() => setModal(false)} onSaved={save} />}</section>
}

export function DocumentsPreviewView() {
  const references = useReferences()
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [query, setQuery] = useState('')
  const [company, setCompany] = useState('')
  const [type, setType] = useState('')
  const [location, setLocation] = useState('')
  const [stage, setStage] = useState<number | null>(null)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<DocumentItem | null>(null)
  const stages = references.stages.length ? references.stages : defaultStages
  const load = () => fetch('/api/documents?limit=500').then((r) => r.json()).then(setDocuments)
  useEffect(() => { load() }, [])
  const filtered = documents.filter((document) => {
    const text = `${document.contrat.assure.nom} ${document.contrat.assure.code || ''} ${document.contrat.police || ''} ${document.contrat.nature} ${document.nature} ${document.numero || ''}`.toLowerCase()
    return (!query || text.includes(query.toLowerCase())) && (!company || document.contrat.compagnie.nom === company) && (!type || document.type === type) && (!location || document.contrat.lieu === location) && (stage === null || document.etapeId === stage)
  })
  const save = async (form: DocumentForm) => { const method = editing ? 'PUT' : 'POST'; const url = editing ? `/api/documents/${editing.id}` : '/api/documents'; await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, etapeId: Number(form.etapeId) }) }); setModal(false); setEditing(null); load() }
  const updateStage = async (id: number, etapeId: number) => { await fetch(`/api/documents/${id}/stage`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ etapeId }) }); load() }
  const remove = async (id: number) => { if (!window.confirm('Supprimer définitivement ce document ?')) return; await fetch(`/api/documents/${id}`, { method: 'DELETE' }); load() }
  return <section className="documents-preview"><div className="documents-heading"><div><h2>Documents</h2><p className="muted">Contrats et avenants, présentés comme dans le fichier de suivi</p></div><div className="document-actions"><span className="tag contract">Contrat</span><span className="tag amendment">Avenant</span><button className="primary-button" onClick={() => setModal(true)}>Ajouter un document</button></div></div><div className="pipeline">{stages.map((item, index) => <button key={item.id} className={stage === index ? 'pipeline-step selected' : 'pipeline-step'} onClick={() => setStage(stage === index ? null : index)}><strong>{documents.filter((document) => document.etapeId === index).length}</strong><span>{item.label}</span></button>)}</div><div className="document-filters"><input placeholder="Rechercher un assuré, une police, un avenant..." value={query} onChange={(event) => setQuery(event.target.value)} /><select value=""><option value="">Toutes les branches</option></select><select value={company} onChange={(event) => setCompany(event.target.value)}><option value="">Toutes les compagnies</option>{references.companies.map((item) => <option key={item.nom}>{item.nom}</option>)}</select><select value={type} onChange={(event) => setType(event.target.value)}><option value="">Tous les types</option><option value="CONTRAT">Contrat</option><option value="AVENANT">Avenant</option></select><select value={location} onChange={(event) => setLocation(event.target.value)}><option value="">Fronté et local</option>{references.locations.map((item) => <option key={item}>{item}</option>)}</select>{(query || company || type || location || stage !== null) && <button className="outline-button" onClick={() => { setQuery(''); setCompany(''); setType(''); setLocation(''); setStage(null) }}>Réinitialiser</button>}</div><div className="documents-table-wrap"><table className="documents-wide-table"><thead><tr><th>DATE DE L’ÉTAPE</th><th>CODE ASSURÉ</th><th>ASSURÉ</th><th>N° DE POLICE</th><th>NATURE POLICE</th><th>COMPAGNIE</th><th>DATE D’EFFET</th><th>AVENANT / CONTRAT</th><th>NATURE DOCUMENT</th><th>N° AVENANT</th><th>ÉTAPE</th><th>FRONTÉ / LOCAL</th><th>REMARQUE</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map((document) => <tr key={document.id}><td>{document.dateEffet ? document.dateEffet.slice(0, 10).split('-').reverse().join('/') : '—'}</td><td>{document.contrat.assure.code || '—'}</td><td><strong>{document.contrat.assure.nom}</strong></td><td>{document.contrat.police || '—'}</td><td>{document.contrat.nature}</td><td>{document.contrat.compagnie.nom}</td><td>{document.dateEffet ? document.dateEffet.slice(0, 10).split('-').reverse().join('/') : '—'}</td><td><span className={`tag ${document.type === 'AVENANT' ? 'amendment' : 'contract'}`}>{document.type === 'AVENANT' ? 'Avenant' : 'Contrat'}</span></td><td>{document.nature}</td><td>{document.numero || '—'}</td><td><select className="table-stage" value={document.etapeId} onChange={(event) => updateStage(document.id, Number(event.target.value))}>{stages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></td><td>{document.contrat.lieu || '—'}</td><td className="table-remark">{document.remarque || '—'}</td><td className="document-actions-cell"><button className="table-button" onClick={() => { setEditing(document); setModal(true) }}>Modifier</button><button className="table-button danger" onClick={() => remove(document.id)}>Supprimer</button></td></tr>)}</tbody></table>{filtered.length === 0 && <p className="empty">Aucun document ne correspond aux filtres.</p>}</div>{modal && <DocumentModal references={references} initial={emptyDocument()} onClose={() => setModal(false)} onSaved={save} />}</section>
}

type AuthUser = { id: number; username: string; displayName: string; role: string }

function LoginView({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ username, password }) })
    if (!response.ok) { setError('Identifiant ou mot de passe incorrect'); return }
    onLogin(await response.json())
  }
  return <main className="auth-page"><section className="auth-card"><div className="brand-lockup"><img className="ars-logo" src="/logo-ars.png" alt="ARS Tunisie" onError={(event) => { event.currentTarget.style.display='none' }} /><div><strong>E-SUIV</strong><span>ARS Tunisie</span></div></div><p className="eyebrow">PORTAIL INTERNE · ARS TUNISIE</p><h1>Connexion</h1><p className="muted">Suivi des dossiers contractuels</p><form onSubmit={submit}><label>Nom utilisateur<input autoFocus required value={username} onChange={(event) => setUsername(event.target.value)} /></label><label>Mot de passe<input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="auth-error">{error}</p>}<button className="primary-button">Se connecter</button></form></section></main>
}

function UsersView() {
  type ManagedUser = { id: number; username: string; displayName: string; role: string }
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [form, setForm] = useState({ username: '', displayName: '', password: '', role: 'USER' })
  const [message, setMessage] = useState('')
  const load = () => fetch('/api/users', { credentials: 'include' }).then((r) => r.ok ? r.json() : []).then(setUsers)
  useEffect(() => { load() }, [])
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setMessage('')
    const response = await fetch('/api/users', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    if (!response.ok) { setMessage('Utilisateur invalide ou nom déjà utilisé'); return }
    setForm({ username: '', displayName: '', password: '', role: 'USER' })
    setMessage('Utilisateur ajouté')
    load()
  }
  return <section className="crud-layout users-view"><article className="panel form-panel"><h2>Ajouter un utilisateur</h2><form onSubmit={save}><label>Nom utilisateur<input required value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} /></label><label>Nom affiché<input required value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} /></label><label>Mot de passe<input required minLength={8} type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label><label>Rôle<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option>USER</option><option>ADMIN</option></select></label><button className="primary-button">Ajouter</button>{message && <p className="muted">{message}</p>}</form></article><article className="panel"><h2>Utilisateurs</h2><div className="table-wrap"><table><thead><tr><th>UTILISATEUR</th><th>NOM</th><th>RÔLE</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td>{user.username}</td><td>{user.displayName}</td><td>{user.role}</td></tr>)}</tbody></table></div></article></section>
}

function DocumentsModernView() {
  const references = useReferences()
  const [items, setItems] = useState<DocumentItem[]>([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [search, setSearch] = useState('')
  const [company, setCompany] = useState('')
  const [type, setType] = useState('')
  const [location, setLocation] = useState('')
  const [stage, setStage] = useState<string>('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<DocumentItem | null>(null)
  const [importModal, setImportModal] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<any | null>(null)
  const [importResult, setImportResult] = useState<any | null>(null)

  const load = async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), search, company, type, location, stage })
    const response = await fetch(`/api/documents?${params.toString()}`)
    if (!response.ok) return
    const data = await response.json()
    setItems(data.items || [])
    setTotal(data.total || 0)
    setPages(data.pages || 1)
  }
  useEffect(() => { load() }, [page, pageSize, search, company, type, location, stage])

  const openAdd = () => { setEditing(null); setModal(true) }
  const save = async (form: DocumentForm) => {
    const url = editing ? `/api/documents/${editing.id}` : '/api/documents'
    const response = await fetch(url, { method: editing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, etapeId: Number(form.etapeId) }) })
    if (!response.ok) return
    setModal(false); setEditing(null); load()
  }
  const remove = async (id: number) => { if (!window.confirm('Supprimer définitivement ce document ?')) return; await fetch(`/api/documents/${id}`, { method: 'DELETE' }); load() }

  const previewImport = async () => {
    if (!file) return
    const form = new FormData(); form.append('file', file)
    const response = await fetch('/api/documents/import/preview', { method: 'POST', body: form })
    const data = await response.json()
    if (response.ok) setPreview(data)
  }
  const confirmImport = async () => {
    if (!preview) return
    const validRows = preview.preview.filter((row: any) => row.valid)
    const response = await fetch('/api/documents/import/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rows: preview.preview }) })
    const data = await response.json(); setImportResult({ ...data, rejected: preview.preview.length - validRows.length })
  }
  const downloadReport = async () => {
    if (!importResult) return
    const response = await fetch('/api/documents/import/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ errors: importResult.errors || [] }) })
    const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'rapport-import.xlsx'; link.click(); URL.revokeObjectURL(url)
  }

  const resetFilters = () => { setSearch(''); setCompany(''); setType(''); setLocation(''); setStage(''); setPage(1) }
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)

  return <section className="documents-preview"><div className="documents-heading"><div><h2>Documents</h2><p className="muted">Contrats et avenants, présentés comme dans le fichier de suivi</p></div><div className="document-actions"><span className="tag contract">Contrat</span><span className="tag amendment">Avenant</span><button className="outline-button" onClick={() => { setFile(null); setPreview(null); setImportResult(null); setImportModal(true) }}>Importation en masse</button><button className="primary-button" onClick={openAdd}>Ajouter un document</button></div></div><div className="pipeline">{(references.stages.length ? references.stages : defaultStages).map((item) => <button key={item.id} className={stage === String(item.id) ? 'pipeline-step selected' : 'pipeline-step'} onClick={() => { setStage(stage === String(item.id) ? '' : String(item.id)); setPage(1) }}><strong>{items.filter((document) => document.etapeId === item.id).length}</strong><span>{item.label}</span></button>)}</div><div className="document-filters"><input placeholder="Rechercher un assuré, une police, un avenant..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} /><select value={company} onChange={(event) => { setCompany(event.target.value); setPage(1) }}><option value="">Toutes les compagnies</option>{references.companies.map((item) => <option key={item.nom}>{item.nom}</option>)}</select><select value={type} onChange={(event) => { setType(event.target.value); setPage(1) }}><option value="">Tous les types</option><option value="CONTRAT">Contrat</option><option value="AVENANT">Avenant</option></select><select value={location} onChange={(event) => { setLocation(event.target.value); setPage(1) }}><option value="">Fronté et local</option>{references.locations.map((item) => <option key={item}>{item}</option>)}</select>{(search || company || type || location || stage) && <button className="outline-button" onClick={resetFilters}>Réinitialiser</button>}</div><div className="documents-table-wrap"><table className="documents-wide-table"><thead><tr><th>DATE DE L’ÉTAPE</th><th>CODE ASSURÉ</th><th>ASSURÉ</th><th>N° DE POLICE</th><th>NATURE POLICE</th><th>COMPAGNIE</th><th>DATE D’EFFET</th><th>AVENANT / CONTRAT</th><th>NATURE DOCUMENT</th><th>N° AVENANT</th><th>ÉTAPE</th><th>FRONTÉ / LOCAL</th><th>REMARQUE</th><th>ACTIONS</th></tr></thead><tbody>{items.map((document) => <tr key={document.id}><td>{document.dateEtape ? document.dateEtape.slice(0, 10).split('-').reverse().join('/') : '—'}</td><td>{document.contrat.assure.code || '—'}</td><td><strong>{document.contrat.assure.nom}</strong></td><td>{document.contrat.police || '—'}</td><td>{document.contrat.nature}</td><td>{document.contrat.compagnie.nom}</td><td>{document.dateEffet ? document.dateEffet.slice(0, 10).split('-').reverse().join('/') : '—'}</td><td><span className={`tag ${document.type === 'AVENANT' ? 'amendment' : 'contract'}`}>{document.type === 'AVENANT' ? 'Avenant' : 'Contrat'}</span></td><td>{document.nature}</td><td>{document.numero || '—'}</td><td><select className="table-stage" value={document.etapeId} onChange={(event) => { fetch(`/api/documents/${document.id}/stage`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ etapeId: Number(event.target.value) }) }).then(load) }}>{(references.stages.length ? references.stages : defaultStages).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></td><td>{document.contrat.lieu || '—'}</td><td className="table-remark">{document.remarque || '—'}</td><td className="document-actions-cell"><button className="table-button" onClick={() => { setEditing(document); setModal(true) }}>Modifier</button><button className="table-button danger" onClick={() => remove(document.id)}>Supprimer</button></td></tr>)}</tbody></table>{items.length === 0 && <p className="empty">Aucun document ne correspond aux filtres.</p>}</div><div className="pagination-bar"><span>{total === 0 ? '0 document' : `${start} à ${end} sur ${total} documents`}</span><label>Par page<select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1) }}><option>10</option><option>25</option><option>50</option><option>100</option></select></label><div className="pagination-controls"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Précédente</button>{Array.from({ length: pages }, (_, index) => index + 1).filter((number) => number === 1 || number === pages || Math.abs(number - page) <= 2).map((number) => <button key={number} className={number === page ? 'active' : ''} onClick={() => setPage(number)}>{number}</button>)}<button disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivante ›</button></div></div>{modal && <DocumentModal mode={editing ? 'edit' : 'add'} initial={editing ? { dateEtape: editing.dateEtape?.slice(0, 10) || today(), etapeId: editing.etapeId, nomAssure: editing.contrat.assure.nom, codeAssure: editing.contrat.assure.code || '', police: editing.contrat.police || '', naturePolice: editing.contrat.nature, compagnie: editing.contrat.compagnie.nom, dateEffet: editing.dateEffet?.slice(0, 10) || '', type: editing.type as 'CONTRAT' | 'AVENANT', natureDocument: editing.nature, numero: editing.numero || '', lieu: editing.contrat.lieu || 'LOCAL', remarque: editing.remarque || '' } : emptyDocument()} references={references} onClose={() => { setModal(false); setEditing(null) }} onSaved={save} />}{importModal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setImportModal(false) }}><div className="modal import-modal"><div className="modal-heading"><h2>Importation en masse</h2><button className="modal-close" onClick={() => setImportModal(false)}>×</button></div><label className="drop-zone"><input type="file" accept=".xlsx,.xls" onChange={(event) => { setFile(event.target.files?.[0] || null); setPreview(null); setImportResult(null) }} /><strong>{file ? file.name : 'Sélectionner ou déposer un fichier Excel'}</strong>{file && <span>{Math.ceil(file.size / 1024)} Ko</span>}</label>{preview && <><p className="import-summary">{preview.analyzed} lignes analysées · {preview.duplicateCount} doublons</p><div className="preview-list"><table><thead><tr><th>Ligne</th><th>Assuré</th><th>Police</th><th>Type</th><th>Étape</th><th>Résultat</th></tr></thead><tbody>{preview.preview.slice(0, 100).map((row: any) => <tr key={row.row} className={row.valid ? 'valid-row' : 'error-row'}><td>{row.row}</td><td>{row.nom}</td><td>{row.police || '—'}</td><td>{row.type}</td><td>{row.etape}</td><td>{row.valid ? 'Valide' : row.errors.join(', ')}</td></tr>)}</tbody></table></div></>}<div className="modal-actions">{preview ? <><button className="outline-button" onClick={() => setPreview(null)}>Annuler</button><button className="primary-button" onClick={confirmImport}>Importer les lignes valides</button></> : <button className="primary-button" onClick={previewImport} disabled={!file}>Prévisualiser</button>}</div>{importResult && <div className="import-result"><strong>Résultat</strong><p>{importResult.imported} importées · {importResult.rejected} rejetées · {importResult.duplicates} doublons</p>{(importResult.errors?.length > 0) && <button className="outline-button" onClick={downloadReport}>Télécharger le rapport</button>}<button className="primary-button" onClick={() => { setImportModal(false); load() }}>Terminer</button></div>}</div></div>}</section>
}

function App() {
  const [me, setMe] = useState<AuthUser | null | undefined>(undefined)
  const [active, setActive] = useState<'Tableau de bord' | 'Clients' | 'Documents' | 'Utilisateurs'>('Tableau de bord'); const [selectedClient, setSelectedClient] = useState<number | null>(null); const [metrics, setMetrics] = useState({ clients: 0, contracts: 0, documents: 0, blocked: 0, stages: defaultStages, companies: [] as { name: string; count: number }[] }); const [apiStatus, setApiStatus] = useState('Connexion API...')
  useEffect(() => { fetch('/api/auth/me', { credentials: 'include' }).then((response) => response.ok ? response.json() : null).then(setMe) }, [])
  useEffect(() => { if (me) fetch('/api/dashboard').then((r) => r.json()).then((data) => { setMetrics(data); setApiStatus('API connectée') }).catch(() => setApiStatus('Mode démonstration')) }, [me])
  if (me === undefined) return <main className="auth-page"><p className="muted">Chargement...</p></main>
  if (!me) return <LoginView onLogin={setMe} />
  const max = Math.max(1, ...metrics.stages.map((stage) => stage.count || 0));
  const dashboard = <><section className="kpis"><article className="kpi teal"><span>Clients</span><strong>{metrics.clients}</strong><small>assurés suivis</small></article><article className="kpi blue"><span>Contrats</span><strong>{metrics.contracts}</strong><small>polices actives</small></article><article className="kpi amber"><span>Documents en cours</span><strong>{metrics.documents - (metrics.stages[5]?.count || 0) - (metrics.stages[6]?.count || 0)}</strong><small>à traiter</small></article><article className="kpi red"><span>Dossiers bloqués</span><strong>{metrics.blocked}</strong><small>nécessitent une action</small></article></section><section className="grid-two"><article className="panel"><div className="panel-heading"><div><h2>Documents par étape du circuit</h2><p className="muted">Répartition du portefeuille contractuel</p></div></div><div className="stage-list">{metrics.stages.map((stage) => <div className="stage-row" key={stage.id}><span className="stage-label"><i style={{ backgroundColor: stage.color }} />{stage.label}</span><span className="bar"><i style={{ width: `${(stage.count || 0) / max * 100}%`, backgroundColor: stage.color }} /></span><strong>{stage.count || 0}</strong></div>)}</div></article><article className="panel"><div className="panel-heading"><div><h2>Documents par compagnie</h2><p className="muted">Compagnies les plus représentées</p></div></div><div className="company-list">{metrics.companies.slice(0, 5).map((company) => <div className="company-row" key={company.name}><span>{company.name}</span><span className="bar"><i style={{ width: `${company.count / Math.max(1, metrics.companies[0]?.count || 1) * 100}%` }} /></span><strong>{company.count}</strong></div>)}</div></article></section></>
  return <div className="shell"><aside className="sidebar"><div className="brand"><div className="brand-logo-wrap"><img className="ars-logo" src="/logo-ars.png" alt="ARS Tunisie" onError={(event) => { event.currentTarget.style.display='none' }} /><div><strong>E-SUIV</strong><span>ARS Tunisie · Suivi des dossiers contractuels</span></div></div></div><nav className="navigation"><button className={`nav-item ${active === 'Tableau de bord' ? 'active' : ''}`} onClick={() => { setActive('Tableau de bord'); setSelectedClient(null) }}><span>▦</span> Tableau de bord</button><p>PORTEFEUILLE</p><button className={`nav-item ${active === 'Clients' ? 'active' : ''}`} onClick={() => { setActive('Clients'); setSelectedClient(null) }}><span>♙</span> Clients <b>{metrics.clients}</b></button><button className={`nav-item ${active === 'Documents' ? 'active' : ''}`} onClick={() => { setActive('Documents'); setSelectedClient(null) }}><span>▤</span> Documents <b>{metrics.documents}</b></button>{me.role === 'ADMIN' && <button className={`nav-item ${active === 'Utilisateurs' ? 'active' : ''}`} onClick={() => setActive('Utilisateurs')}><span>♙</span> Utilisateurs</button>}</nav><div className="sidebar-footer"><small className="api-status"><i /> {apiStatus}</small><button className="logout-button" onClick={async () => { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); setMe(null) }}>Se déconnecter</button></div></aside><main className="content"><header className="page-header"><div><div className="header-identity"><img className="ars-logo" src="/logo-ars.png" alt="ARS Tunisie" onError={(event) => { event.currentTarget.style.display='none' }} /><span>E-SUIV · ARS TUNISIE</span></div><h1>{active}</h1><p className="muted">Suivi des dossiers contractuels</p></div></header>{active === 'Clients' && selectedClient !== null ? <ClientDetailView id={selectedClient} onBack={() => setSelectedClient(null)} /> : active === 'Clients' ? <ClientsView onOpen={setSelectedClient} /> : active === 'Documents' ? <DocumentsModernView /> : active === 'Utilisateurs' ? <UsersView /> : dashboard}</main></div>
}

export default App