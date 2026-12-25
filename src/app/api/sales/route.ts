import { NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

export const dynamic = 'force-dynamic'

const salesFilePath = path.resolve(process.cwd(), 'data', 'sales.json')

type Sale = {
  id: string
  total: number
  items?: unknown
  created_at: string
}

async function readSales(): Promise<Sale[]> {
  try {
    return JSON.parse(await fs.readFile(salesFilePath, 'utf-8'))
  } catch {
    return []
  }
}

export async function GET() {
  return NextResponse.json(await readSales())
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const sales = await readSales()
    const sale: Sale = {
      id: uuidv4(),
      total: Number(body.total) || 0,
      items: body.items ?? [],
      created_at: new Date().toISOString(),
    }
    sales.unshift(sale)
    await fs.mkdir(path.dirname(salesFilePath), { recursive: true })
    await fs.writeFile(salesFilePath, JSON.stringify(sales, null, 2), 'utf-8')
    return NextResponse.json(sale, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
