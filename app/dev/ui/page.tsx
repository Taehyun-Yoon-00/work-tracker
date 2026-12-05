import { notFound } from 'next/navigation'
import Showcase from './Showcase'

// 공통 UI 견본. 디자인을 다듬을 때 모든 변형·상태를 한 화면에서 보기 위한 개발용 페이지라
// 운영 빌드에서는 열리지 않는다.
export default function UiShowcasePage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <Showcase />
}
