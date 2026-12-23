// Every file of sprites, so an author adds one without touching anything else.
import.meta.glob(['./*.ts', '!./all.ts', '!./sprites.ts', '!./clothes.ts', '!./names.ts'], { eager: true })
