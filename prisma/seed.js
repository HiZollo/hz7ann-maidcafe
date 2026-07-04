const { PrismaClient } = require('../generated/prisma')
const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3')
const { DEFAULT_SHOPS } = require('../game/constants')
require('dotenv').config()

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
})

const prisma = new PrismaClient({
  adapter: adapter,
})

async function main() {
  console.log('🌱 開始載入資料庫初始化資料......')

  console.log('建立店鋪資料......')
  for (const shop of DEFAULT_SHOPS) {
    const upsertedShop = await prisma.shop.upsert({
      where: { id: shop.id },
      update: { name: shop.name },
      create: {
        id: shop.id,
        name: shop.name,
      }
    })
    console.log(`成功建立/更新店鋪: ${upsertedShop.name} (ID: ${upsertedShop.id})`)
  }

  console.log('建立系統設定......')
  const config = await prisma.systemConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {}
  })
  console.log(`成功建立/更新系統設定`)

  console.log('✅ 資料庫初始化完成！')
}

main()
  .catch((e) => {
    console.error('❌ 初始化失敗：', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
