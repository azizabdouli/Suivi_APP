import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import session from 'express-session';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
process.env.DATABASE_URL ??= 'postgresql://suivi_app:suivi_app_dev@localhost:5432/suivi_contractuel';
const app = express();
const prisma = new PrismaClient();
const port = Number(process.env.PORT ?? 3000);
app.use(cors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(session({ secret: process.env.SESSION_SECRET ?? 'suivi-contractuel-dev-secret', resave: false, saveUninitialized: false, cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 8 * 60 * 60 * 1000 } }));
const requireAuth = (request, response, next) => {
    if (!request.session.userId)
        return response.status(401).json({ error: 'Authentification requise' });
    next();
};
const requireAdmin = async (request, response, next) => {
    if (!request.session.userId)
        return response.status(401).json({ error: 'Authentification requise' });
    const user = await prisma.user.findUnique({ where: { id: request.session.userId } });
    if (!user || !user.active || user.role !== 'ADMIN')
        return response.status(403).json({ error: 'Droits administrateur requis' });
    next();
};
app.post('/api/auth/login', async (request, response) => {
    const result = z.object({ username: z.string().trim().min(2), password: z.string().min(1) }).safeParse(request.body);
    if (!result.success)
        return response.status(400).json({ error: 'Identifiants invalides' });
    const user = await prisma.user.findUnique({ where: { username: result.data.username.toLowerCase() } });
    if (!user || !user.active || !(await bcrypt.compare(result.data.password, user.passwordHash)))
        return response.status(401).json({ error: 'Identifiants invalides' });
    request.session.userId = user.id;
    return response.json({ id: user.id, username: user.username, displayName: user.displayName, role: user.role });
});
app.get('/api/auth/me', async (request, response) => {
    if (!request.session.userId)
        return response.status(401).json({ error: 'Non authentifié' });
    const user = await prisma.user.findUnique({ where: { id: request.session.userId }, select: { id: true, username: true, displayName: true, role: true } });
    return user ? response.json(user) : response.status(401).json({ error: 'Session invalide' });
});
app.post('/api/auth/logout', (request, response) => { request.session.destroy(() => response.status(204).send()); });
app.get('/api/health', async (_request, response) => {
    try {
        await prisma.$queryRaw `SELECT 1`;
        return response.json({ status: 'ok', database: 'ok', service: 'suivi-contractuel-api', timestamp: new Date().toISOString() });
    }
    catch {
        return response.status(503).json({ status: 'degraded', database: 'unavailable', service: 'suivi-contractuel-api' });
    }
});
app.use('/api', requireAuth);
const userSchema = z.object({ username: z.string().trim().min(2).max(50), displayName: z.string().trim().min(2).max(100), password: z.string().min(8), role: z.enum(['USER', 'ADMIN']).default('USER') });
app.get('/api/users', requireAdmin, async (_request, response) => {
    const users = await prisma.user.findMany({ select: { id: true, username: true, displayName: true, role: true, active: true, createdAt: true }, orderBy: { username: 'asc' } });
    return response.json(users);
});
app.post('/api/users', requireAdmin, async (request, response) => {
    const result = userSchema.safeParse(request.body);
    if (!result.success)
        return response.status(400).json({ error: 'Utilisateur invalide', details: result.error.flatten() });
    const exists = await prisma.user.findUnique({ where: { username: result.data.username.toLowerCase() } });
    if (exists)
        return response.status(409).json({ error: 'Nom utilisateur déjà utilisé' });
    const user = await prisma.user.create({ data: { username: result.data.username.toLowerCase(), displayName: result.data.displayName, passwordHash: await bcrypt.hash(result.data.password, 12), role: result.data.role }, select: { id: true, username: true, displayName: true, role: true, active: true } });
    return response.status(201).json(user);
});
app.get('/api/dashboard', async (_request, response) => {
    const [clients, contracts, documents, blocked, stages, companies] = await Promise.all([
        prisma.assure.count(),
        prisma.contrat.count(),
        prisma.document.count(),
        prisma.document.count({ where: { remarque: { contains: 'bloqu', mode: 'insensitive' } } }),
        prisma.etape.findMany({ include: { _count: { select: { documents: true } } }, orderBy: { code: 'asc' } }),
        prisma.compagnie.findMany({ include: { _count: { select: { contrats: true } } }, orderBy: { nom: 'asc' } }),
    ]);
    return response.json({ clients, contracts, documents, blocked, stages: stages.map((stage) => ({ code: stage.code, label: stage.libelle, color: stage.couleur, count: stage._count.documents })), companies: companies.map((company) => ({ name: company.nom, count: company._count.contrats })) });
});
app.get('/api/references', async (_request, response) => {
    const [risks, naturesAvenant, companies, stages] = await Promise.all([
        prisma.natureRisque.findMany({ where: { isReference: true }, orderBy: { libelle: 'asc' } }),
        prisma.natureAvenant.findMany({ orderBy: { libelle: 'asc' } }),
        prisma.compagnie.findMany({ where: { isReference: true }, orderBy: { nom: 'asc' } }),
        prisma.etape.findMany({ orderBy: { code: 'asc' } }),
    ]);
    return response.json({ risks, naturesAvenant, companies, stages: stages.map((stage) => ({ id: stage.code, label: stage.libelle, color: stage.couleur })), locations: ['LOCAL', 'FRONTE'], documentTypes: ['CONTRAT', 'AVENANT'] });
});
app.get('/api/documents', async (request, response) => {
    const page = Math.max(1, Number(request.query.page ?? 1));
    const pageSize = [10, 25, 50, 100].includes(Number(request.query.pageSize)) ? Number(request.query.pageSize) : 25;
    const search = String(request.query.search ?? '').trim();
    const company = String(request.query.company ?? '').trim();
    const type = String(request.query.type ?? '').trim();
    const location = String(request.query.location ?? '').trim();
    const stageValue = request.query.stage === '' ? null : Number(request.query.stage);
    const stage = Number.isInteger(stageValue) ? stageValue : null;
    const where = {};
    if (search)
        where.contrat = { ...(where.contrat || {}), OR: [{ assure: { OR: [{ nom: { contains: search, mode: 'insensitive' } }, { code: { contains: search, mode: 'insensitive' } }] } }, { police: { contains: search, mode: 'insensitive' } }, { nature: { contains: search, mode: 'insensitive' } }] };
    if (company)
        where.contrat = { ...(where.contrat || {}), compagnie: { nom: company } };
    if (type)
        where.type = type;
    if (location)
        where.contrat = { ...(where.contrat || {}), lieu: location };
    if (stage !== null)
        where.etapeId = stage;
    const [total, documents] = await Promise.all([
        prisma.document.count({ where }),
        prisma.document.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { updatedAt: 'desc' }, include: { etape: true, contrat: { include: { assure: true, compagnie: true } } } }),
    ]);
    const normalizedDocuments = documents.map((document) => ({ ...document, stageName: document.etape?.libelle || '', stage: { id: document.etape?.code ?? document.etapeId, label: document.etape?.libelle || '', color: document.etape?.couleur || '' } }));
    return response.json({ items: normalizedDocuments, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) });
});
const excelUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 }, fileFilter: (_request, file, callback) => callback(null, /\.(xlsx|xls)$/i.test(file.originalname)) });
const normalizeHeader = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
const excelValue = (row, aliases) => { const found = Object.entries(row).find(([header]) => aliases.some((alias) => normalizeHeader(header) === normalizeHeader(alias))); return found?.[1]; };
app.post('/api/documents/import/preview', requireAuth, excelUpload.single('file'), async (request, response) => {
    if (!request.file)
        return response.status(400).json({ error: 'Fichier Excel requis (.xlsx ou .xls)' });
    const workbook = XLSX.read(request.file.buffer, { type: 'buffer', cellDates: true });
    const sheetName = workbook.SheetNames.find((name) => name.toUpperCase() === 'ETAT') ?? workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    if (!sheet)
        return response.status(400).json({ error: 'Feuille Excel introuvable' });
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: null });
    const preview = [];
    let duplicateCount = 0;
    for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        const nom = String(excelValue(row, ['ASSURE']) ?? '').trim();
        const police = String(excelValue(row, ['N° DE POLICE', 'NUMERO DE POLICE']) ?? '').trim() || null;
        const naturePolice = String(excelValue(row, ['NATURE POLICE']) ?? '').trim();
        const compagnie = String(excelValue(row, ['COMPAGNIE']) ?? '').trim();
        const type = String(excelValue(row, ["L'AVENANT/CONTRAT", 'TYPE DOCUMENT']) ?? '').trim().toUpperCase();
        const natureDocument = String(excelValue(row, ['NATURE DOCUMENT', 'NATURE  DOCUMENT']) ?? '').trim();
        const numero = String(excelValue(row, ['N° AVENANT', 'NUMERO AVENANT']) ?? '').trim() || null;
        const rawStage = Number(excelValue(row, ['ETAPE']));
        const errors = [];
        if (!nom)
            errors.push('Assuré obligatoire');
        if (!naturePolice)
            errors.push('Nature police obligatoire');
        if (!compagnie)
            errors.push('Compagnie obligatoire');
        if (!['CONTRAT', 'AVENANT', 'NOTE DE COUVERTURE', 'CONTRAT DE MARCHE', 'CAUTION DEFINITIVE'].includes(type))
            errors.push('Type de document invalide');
        if (!Number.isInteger(rawStage) || rawStage < 0 || rawStage > 6)
            errors.push('Étape invalide');
        let duplicate = false;
        if (nom && police) {
            duplicate = await prisma.document.count({ where: { type, nature: natureDocument, numero, contrat: { police, assure: { nom: { equals: nom, mode: 'insensitive' } } } } }) > 0;
            if (duplicate)
                duplicateCount++;
        }
        preview.push({ row: index + 2, nom, police, naturePolice, compagnie, type, natureDocument, numero, etape: rawStage, valid: errors.length === 0 && !duplicate, duplicate, errors });
    }
    return response.json({ fileName: request.file.originalname, size: request.file.size, sheetName, analyzed: rows.length, duplicateCount, preview });
});
app.post('/api/documents/import/confirm', requireAuth, async (request, response) => {
    const rows = Array.isArray(request.body.rows) ? request.body.rows : [];
    let imported = 0;
    const errors = [];
    for (const row of rows) {
        if (!row.valid || row.duplicate)
            continue;
        try {
            const assure = await prisma.assure.findFirst({ where: row.nom ? { nom: { equals: row.nom, mode: 'insensitive' } } : undefined }) ?? await prisma.assure.create({ data: { nom: row.nom } });
            const compagnie = await prisma.compagnie.upsert({ where: { nom: row.compagnie }, update: {}, create: { nom: row.compagnie } });
            const contrat = await prisma.contrat.findFirst({ where: { assureId: assure.id, compagnieId: compagnie.id, police: row.police, nature: row.naturePolice } }) ?? await prisma.contrat.create({ data: { assureId: assure.id, compagnieId: compagnie.id, police: row.police, nature: row.naturePolice, lieu: 'LOCAL' } });
            await prisma.document.create({ data: { contratId: contrat.id, etapeId: row.etape, type: row.type, nature: row.natureDocument || 'MISE EN PLACE', numero: row.numero } });
            imported++;
        }
        catch (error) {
            errors.push({ row: row.row, error: error?.message ?? 'Erreur inconnue' });
        }
    }
    return response.json({ analyzed: rows.length, imported, rejected: rows.length - imported, duplicates: rows.filter((row) => row.duplicate).length, errors });
});
app.post('/api/documents/import/report', requireAuth, async (request, response) => {
    const errors = Array.isArray(request.body.errors) ? request.body.errors : [];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(errors), 'Erreurs');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    response.setHeader('Content-Disposition', 'attachment; filename="rapport-import.xlsx"');
    response.send(buffer);
});
const clientSchema = z.object({ nom: z.string().trim().min(2), code: z.string().trim().nullable().optional(), contact: z.string().trim().nullable().optional() });
const documentSchema = z.object({
    assureId: z.number().int().positive().optional(),
    nomAssure: z.string().trim().min(2),
    codeAssure: z.string().trim().nullable().optional(),
    compagnie: z.string().trim().min(1),
    police: z.string().trim().nullable().optional(),
    naturePolice: z.string().trim().min(1),
    lieu: z.string().trim().nullable().optional(),
    type: z.string().trim().min(1),
    natureDocument: z.string().trim().min(1),
    numero: z.string().trim().nullable().optional(),
    etapeId: z.number().int().min(0).max(6),
    dateEtape: z.string().nullable().optional(),
    dateEffet: z.string().nullable().optional(),
    remarque: z.string().trim().nullable().optional(),
});
app.get('/api/clients', async (request, response) => {
    const search = String(request.query.search ?? '').trim();
    const page = Math.max(1, Number(request.query.page ?? 1));
    const pageSize = [10, 25, 50, 100].includes(Number(request.query.pageSize)) ? Number(request.query.pageSize) : 25;
    const paginated = request.query.page !== undefined || request.query.pageSize !== undefined;
    const where = search ? { OR: [{ nom: { contains: search, mode: 'insensitive' } }, { code: { contains: search, mode: 'insensitive' } }] } : undefined;
    const [total, clients] = await Promise.all([
        prisma.assure.count({ where }),
        paginated
            ? prisma.assure.findMany({
                where,
                include: { contrats: { include: { documents: { select: { id: true, etapeId: true } } } } },
                orderBy: { nom: 'asc' },
                skip: (page - 1) * pageSize,
                take: pageSize,
            })
            : prisma.assure.findMany({
                where,
                include: { contrats: { include: { documents: { select: { id: true, etapeId: true } } } } },
                orderBy: { nom: 'asc' },
                take: 500,
            }),
    ]);
    const items = clients.map(({ contrats, ...client }) => ({ ...client, _count: { contrats: contrats.length }, documents: contrats.reduce((count, contrat) => count + contrat.documents.length, 0), inProgress: contrats.reduce((count, contrat) => count + contrat.documents.filter((document) => document.etapeId < 5).length, 0) }));
    return response.json(paginated ? { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) } : items);
});
app.post('/api/clients', async (request, response) => {
    const result = clientSchema.safeParse(request.body);
    if (!result.success)
        return response.status(400).json({ error: 'Client invalide', details: result.error.flatten() });
    const client = await prisma.assure.create({ data: { nom: result.data.nom, code: result.data.code || null, contact: result.data.contact || null } });
    return response.status(201).json(client);
});
app.get('/api/clients/:id', async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id))
        return response.status(400).json({ error: 'Identifiant invalide' });
    const client = await prisma.assure.findUnique({ where: { id }, include: { contrats: { include: { compagnie: true, documents: { include: { etape: true }, orderBy: { updatedAt: 'desc' } } }, orderBy: { nature: 'asc' } } } });
    if (!client)
        return response.status(404).json({ error: 'Client introuvable' });
    const normalized = { ...client, contrats: client.contrats.map((contrat) => ({ ...contrat, documents: contrat.documents.map((document) => ({ ...document, stageName: document.etape?.libelle || '', stage: { id: document.etape?.code ?? document.etapeId, label: document.etape?.libelle || '', color: document.etape?.couleur || '' } })) })) };
    return response.json(normalized);
});
app.put('/api/clients/:id', async (request, response) => {
    const result = clientSchema.safeParse(request.body);
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || !result.success)
        return response.status(400).json({ error: 'Client invalide' });
    const client = await prisma.assure.update({ where: { id }, data: { nom: result.data.nom, code: result.data.code || null, contact: result.data.contact || null } });
    return response.json(client);
});
app.delete('/api/clients/:id', async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id))
        return response.status(400).json({ error: 'Identifiant invalide' });
    await prisma.$transaction(async (transaction) => {
        const contracts = await transaction.contrat.findMany({ where: { assureId: id }, select: { id: true } });
        const contractIds = contracts.map((contract) => contract.id);
        if (contractIds.length)
            await transaction.document.deleteMany({ where: { contratId: { in: contractIds } } });
        await transaction.contrat.deleteMany({ where: { assureId: id } });
        await transaction.assure.delete({ where: { id } });
    });
    return response.status(204).send();
});
const dateOrNull = (value) => value ? new Date(value) : null;
async function findOrCreateContract(data) {
    const assure = data.assureId ? await prisma.assure.findUnique({ where: { id: data.assureId } }) : await prisma.assure.findFirst({ where: data.codeAssure ? { code: data.codeAssure } : { nom: data.nomAssure } });
    const assureRecord = assure ?? await prisma.assure.create({ data: { nom: data.nomAssure, code: data.codeAssure || null } });
    const compagnie = await prisma.compagnie.upsert({ where: { nom: data.compagnie }, update: {}, create: { nom: data.compagnie } });
    const existing = await prisma.contrat.findFirst({ where: { assureId: assureRecord.id, compagnieId: compagnie.id, police: data.police || null, nature: data.naturePolice } });
    const contrat = existing ?? await prisma.contrat.create({ data: { assureId: assureRecord.id, compagnieId: compagnie.id, police: data.police || null, nature: data.naturePolice, lieu: data.lieu || null } });
    return contrat;
}
app.post('/api/documents', async (request, response) => {
    const result = documentSchema.safeParse(request.body);
    if (!result.success)
        return response.status(400).json({ error: 'Document invalide', details: result.error.flatten() });
    const contrat = await findOrCreateContract(result.data);
    const document = await prisma.document.create({ data: { contratId: contrat.id, etapeId: result.data.etapeId, type: result.data.type, nature: result.data.natureDocument || 'MISE EN PLACE', numero: result.data.numero || null, dateEffet: dateOrNull(result.data.dateEffet), dateEtape: dateOrNull(result.data.dateEtape), remarque: result.data.remarque || null } });
    return response.status(201).json(document);
});
app.put('/api/documents/:id', async (request, response) => {
    const result = documentSchema.safeParse(request.body);
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || !result.success)
        return response.status(400).json({ error: 'Document invalide' });
    const existing = await prisma.document.findUnique({ where: { id }, include: { contrat: true } });
    if (!existing)
        return response.status(404).json({ error: 'Document introuvable' });
    const compagnie = await prisma.compagnie.upsert({ where: { nom: result.data.compagnie }, update: {}, create: { nom: result.data.compagnie } });
    await prisma.assure.update({ where: { id: existing.contrat.assureId }, data: { nom: result.data.nomAssure, code: result.data.codeAssure || null } });
    await prisma.contrat.update({ where: { id: existing.contratId }, data: { compagnieId: compagnie.id, police: result.data.police || null, nature: result.data.naturePolice, lieu: result.data.lieu || null } });
    const document = await prisma.document.update({ where: { id }, data: { etapeId: result.data.etapeId, type: result.data.type, nature: result.data.natureDocument || 'MISE EN PLACE', numero: result.data.numero || null, dateEffet: dateOrNull(result.data.dateEffet), dateEtape: dateOrNull(result.data.dateEtape), remarque: result.data.remarque || null } });
    return response.json(document);
});
app.patch('/api/documents/:id/stage', async (request, response) => {
    const id = Number(request.params.id);
    const result = z.object({ etapeId: z.number().int().min(0).max(6) }).safeParse(request.body);
    if (!Number.isInteger(id) || !result.success)
        return response.status(400).json({ error: 'Étape invalide' });
    const document = await prisma.document.update({ where: { id }, data: { etapeId: result.data.etapeId, dateEtape: new Date() }, include: { etape: true } });
    return response.json({ ...document, stageName: document.etape?.libelle || '', stage: { id: document.etape?.code ?? document.etapeId, label: document.etape?.libelle || '', color: document.etape?.couleur || '' } });
});
app.delete('/api/documents/:id', async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id))
        return response.status(400).json({ error: 'Identifiant invalide' });
    await prisma.document.delete({ where: { id } });
    return response.status(204).send();
});
app.post('/api/stages/validate', (request, response) => {
    const result = z.object({ label: z.string().min(1), color: z.string().regex(/^#[0-9a-f]{6}$/i), count: z.number().int().nonnegative() }).safeParse(request.body);
    if (!result.success)
        return response.status(400).json({ error: 'Étape invalide', details: result.error.flatten() });
    return response.status(201).json(result.data);
});
app.use((_request, response) => response.status(404).json({ error: 'Route introuvable' }));
async function ensureAdmin() {
    const count = await prisma.user.count();
    if (count === 0) {
        await prisma.user.create({
            data: {
                username: 'admin',
                displayName: 'Administrateur',
                passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD ?? 'admin123', 12),
                role: 'ADMIN',
                active: true,
            },
        });
    }
}
ensureAdmin()
    .then(() => app.listen(port, () => console.log(`API started on http://localhost:${port}`)))
    .catch((error) => { console.error(error); process.exitCode = 1; });
