'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Waves, Droplets, Fish, AlertTriangle, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const [mousePosition, setMousePosition] = useState({ x: 50, y: 50 });

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const handleMouseMove = (e: MouseEvent) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setMousePosition({
          x: (e.clientX / window.innerWidth) * 100,
          y: (e.clientY / window.innerHeight) * 100,
        });
      }, 50);
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  const wasteTypes = [
    {
      title: 'Plastic Waste',
      description: 'Over 8 million tons of plastic enter the ocean every year. Plastic takes 400+ years to decompose.',
      harmfulness: 'Severe - Causes marine life death',
      stats: '8M+ tons/year',
      icon: <Droplets className="w-8 h-8" />,
      color: 'cyan',
    },
    {
      title: 'Chemical Pollution',
      description: 'Industrial chemicals and heavy metals contaminate ocean waters, causing bioaccumulation.',
      harmfulness: 'Critical - Causes mutations, cancer',
      stats: 'Thousands of chemicals unregulated',
      icon: <AlertTriangle className="w-8 h-8" />,
      color: 'purple',
    },
    {
      title: 'Oil Spills',
      description: 'Oil spills coat marine life, destroy habitats, and persist in ecosystems for decades.',
      harmfulness: 'High - Physical coating, toxic',
      stats: '100M+ gallons in major spills',
      icon: <Waves className="w-8 h-8" />,
      color: 'amber',
    },
    {
      title: 'Microplastics',
      description: 'Tiny plastic particles are everywhere in the ocean, eaten by plankton and accumulating up the food chain.',
      harmfulness: 'Growing - Invisible threat',
      stats: '14M tons on ocean floor',
      icon: <Fish className="w-8 h-8" />,
      color: 'teal',
    },
  ];

  return (
    <div className="min-h-screen text-[#e6f1ff] relative overflow-hidden">
      {/* Underwater background */}
      <div className="underwater-bg" />

      {/* Floating particles */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" id="particles">
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className="particle"
            style={{
              left: `${Math.random() * 100}%`,
              width: `${Math.random() * 4 + 2}px`,
              height: `${Math.random() * 4 + 2}px`,
              animationDelay: `${Math.random() * 20}s`,
              animationDuration: `${Math.random() * 15 + 15}s`,
            }}
          />
        ))}
      </div>

      {/* Background gradient following mouse */}
      <div
        className="fixed inset-0 pointer-events-none opacity-10"
        style={{
          background: `radial-gradient(circle at ${mousePosition.x}% ${mousePosition.y}%, rgba(100, 255, 218, 0.1) 0%, transparent 50%)`,
        }}
      />

      {/* Water waves animation */}
      <div className="fixed bottom-0 left-0 w-full h-32 pointer-events-none overflow-hidden">
        <div className="wave" />
        <div className="wave" />
      </div>

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-2xl font-bold text-[#64ffda]"
          >
            Aqua Shield
          </motion.div>
          <div className="flex items-center gap-3">
            <Link href="/classifier">
              <motion.button
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-5 py-2 rounded-full border border-[#38bdf8] text-[#7dd3fc] hover:bg-[#38bdf8] hover:text-[#0a192f] transition-all duration-300 glow-hover"
              >
                AI Waste Classifier
              </motion.button>
            </Link>
            <Link href="/ocean">
              <motion.button
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-6 py-2 rounded-full border border-[#64ffda] text-[#64ffda] hover:bg-[#64ffda] hover:text-[#0a192f] transition-all duration-300 glow-hover"
              >
                Explore Ocean
              </motion.button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="min-h-screen flex items-center justify-center px-6 pt-20">
        <div className="max-w-6xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-5xl md:text-7xl font-bold mb-8 bg-gradient-to-r from-[#64ffda] to-[#4fc3f7] bg-clip-text text-transparent tracking-wide leading-tight">
              <div className="mb-2">Protect</div>
              <div className="mb-2">Ocean</div>
              <div>Life</div>
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-xl md:text-2xl text-[#8892b0] mb-12 max-w-3xl mx-auto leading-relaxed tracking-wide"
          >
            Every year, millions of tons of waste enter our oceans. Aqua Shield uses AI and real-time monitoring
            to detect, track, and prevent ocean pollution before it's too late.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="flex gap-4 justify-center flex-wrap mb-12"
          >
            <Link href="/ocean">
              <button className="px-8 py-4 rounded-full bg-[#64ffda] text-[#0a192f] font-semibold hover:bg-[#4fc3f7] transition-all duration-300 glow glow-hover flex items-center gap-2">
                Dive Into Ocean
                <ArrowRight className="w-5 h-5" />
              </button>
            </Link>
            <Link href="/classifier">
              <button className="px-8 py-4 rounded-full border border-[#64ffda] text-[#64ffda] font-semibold hover:bg-[#64ffda] hover:text-[#0a192f] transition-all duration-300">
                AI Waste Classifier
              </button>
            </Link>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16"
          >
            {[
              { value: '8M+', label: 'Tons of Plastic/Year' },
              { value: '90%', label: 'Sea Life Affected' },
              { value: '400+', label: 'Years to Decompose' },
            ].map((stat, index) => (
              <div key={index} className="glass rounded-2xl p-6">
                <div className="text-4xl font-bold text-[#64ffda] mb-2">{stat.value}</div>
                <div className="text-[#8892b0]">{stat.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Waste Information Section */}
      <section className="py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl font-bold text-center mb-8 tracking-wide"
          >
            Types of Ocean Pollution
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-[#8892b0] text-center mb-12 max-w-2xl mx-auto leading-relaxed tracking-wide"
          >
            Understanding the different types of pollution is the first step toward protecting our oceans.
          </motion.p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {wasteTypes.map((waste, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ scale: 1.02, y: -5 }}
                className="glass rounded-2xl p-8 cursor-pointer transition-all duration-300 glow-hover"
              >
                <div className={`text-${waste.color}-400 mb-6`}>{waste.icon}</div>
                <h3 className="text-2xl font-bold mb-4 text-[#64ffda] tracking-wide">{waste.title}</h3>
                <p className="text-[#8892b0] mb-6 leading-relaxed tracking-wide">{waste.description}</p>
                <div className="border-t border-[#64ffda]/20 pt-4">
                  <div className="text-sm text-[#64ffda] font-semibold mb-1">Impact</div>
                  <div className="text-[#8892b0]">{waste.harmfulness}</div>
                </div>
                <div className="mt-4 text-sm text-[#64ffda]">{waste.stats}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="glass rounded-3xl p-12 glow"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6 tracking-wide">
              Join the Mission to Save Our Oceans
            </h2>
            <p className="text-[#8892b0] mb-8 text-lg leading-relaxed tracking-wide">
              Aqua Shield combines cutting-edge technology with environmental stewardship to create
              a sustainable future for our oceans.
            </p>
            <Link href="/ocean">
              <button className="px-8 py-4 rounded-full bg-[#64ffda] text-[#0a192f] font-semibold hover:bg-[#4fc3f7] transition-all duration-300 glow glow-hover">
                Get Started
              </button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-[#64ffda]/20">
        <div className="max-w-7xl mx-auto text-center text-[#8892b0]">
          <p>&copy; 2024 Aqua Shield. Protecting our oceans, one sensor at a time.</p>
        </div>
      </footer>
    </div>
  );
}
