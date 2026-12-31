import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/index.css'
import { PetHome } from '@/pages/pet/PetHome'

const container = document.getElementById('root')
if (!container) {
  throw new Error('找不到挂载节点 #root')
}

createRoot(container).render(
  <StrictMode>
    <PetHome />
  </StrictMode>,
)
