import StructuredData1 from './StructuredData1.jsx'
import StructuredData2 from './StructuredData2.jsx'
import Hero from './Hero.jsx'
import About from './About.jsx'
import Tour from './Tour.jsx'
import WorkGrid from './WorkGrid.jsx'
import Contact from './Contact.jsx'

export default function Home() {
  return (
    <main className="bg-paper">
      <StructuredData1 />
      <StructuredData2 />
      <Hero />
      <About />
      <Tour />
      <WorkGrid />
      <Contact />
    </main>
  )
}
