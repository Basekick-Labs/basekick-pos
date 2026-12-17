import { parseId, write } from '@/lib/http'
import { deleteProduct, updateProduct } from '@/lib/pos'

type Ctx = { params: Promise<{ id: string }> }

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params
  return write(req, (body) => updateProduct(parseId(id), body))
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params
  return write(req, async () => {
    await deleteProduct(parseId(id))
    return { ok: true }
  })
}
