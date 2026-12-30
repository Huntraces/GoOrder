import { motion } from 'framer-motion';
import { useState } from 'react';
import appImage7 from '../../assets/image copy 8.png';

export default function PublicContact() {
  const [sent, setSent] = useState(false);
  const handleSubmit = (e) => { e.preventDefault(); setSent(true); };

  return (
    <div>
      <section className="relative min-h-[35vh] md:min-h-[40vh] flex items-center justify-center overflow-hidden bg-[#0d0d0d]">
        <div className="absolute inset-0">
          <img src={appImage7} alt="" className="h-full w-full object-cover" style={{ filter: 'brightness(0.35) saturate(1.05)' }} />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0d0d0d]/80 via-[#0d0d0d]/40 to-[#0d0d0d]" />
        </div>
        <div className="relative z-10 text-center px-5 md:px-8 max-w-3xl">
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-white/40 mb-5"
          >
            Contact
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-3xl sm:text-5xl md:text-6xl font-semibold text-white tracking-tight mb-4"
          >
            Get in Touch
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="text-white/40 text-sm md:text-base max-w-lg mx-auto"
          >
            Have a question or want a custom plan? We would love to hear from you.
          </motion.p>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-[#f7f7f7]">
        <div className="max-w-5xl mx-auto px-5 md:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 md:gap-10">
            {/* Contact Info */}
            <div className="lg:col-span-2">
              <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className="bg-white rounded-lg border border-[#e8e8e8] p-6 md:p-8"
              >
                <h3 className="text-base font-semibold text-[#1a1a1a] mb-6">Contact Information</h3>
                <div className="space-y-5">
                  <div>
                    <p className="text-[#9a9a9a] text-[0.5rem] font-bold tracking-widest uppercase mb-1">Phone</p>
                    <p className="text-[#1a1a1a] text-sm font-medium">7887868580</p>
                  </div>
                  <div>
                    <p className="text-[#9a9a9a] text-[0.5rem] font-bold tracking-widest uppercase mb-1">Email</p>
                    <p className="text-[#1a1a1a] text-sm font-medium">huntraces@Yahoo.com</p>
                  </div>
                  <div>
                    <p className="text-[#9a9a9a] text-[0.5rem] font-bold tracking-widest uppercase mb-1">Address</p>
                    <p className="text-[#1a1a1a] text-sm font-medium leading-relaxed">412220 Shirur,<br />Pune, Maharastra, India</p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Form */}
            <div className="lg:col-span-3">
              <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className="bg-white rounded-lg border border-[#e8e8e8] p-6 md:p-8"
              >
                {sent ? (
                  <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                    className="text-center py-12"
                  >
                    <svg className="w-12 h-12 mx-auto mb-4 text-[#1a1a1a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" />
                    </svg>
                    <h3 className="text-xl md:text-2xl font-semibold text-[#1a1a1a] mb-2">Message Sent!</h3>
                    <p className="text-[#9a9a9a] text-sm">We will get back to you within 24 hours.</p>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <h3 className="text-base font-semibold text-[#1a1a1a] mb-4">Send us a Message</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[#9a9a9a] text-[0.5rem] font-bold tracking-widest uppercase mb-2 block">Name</label>
                        <input required name="name" className="w-full px-4 py-3 rounded-md border border-[#e8e8e8] text-[#1a1a1a] text-sm outline-none focus:border-[#1a1a1a]/40 transition-all bg-white" placeholder="Your name" />
                      </div>
                      <div>
                        <label className="text-[#9a9a9a] text-[0.5rem] font-bold tracking-widest uppercase mb-2 block">Email</label>
                        <input required type="email" name="email" className="w-full px-4 py-3 rounded-md border border-[#e8e8e8] text-[#1a1a1a] text-sm outline-none focus:border-[#1a1a1a]/40 transition-all bg-white" placeholder="you@example.com" />
                      </div>
                    </div>
                    <div>
                      <label className="text-[#9a9a9a] text-[0.5rem] font-bold tracking-widest uppercase mb-2 block">Subject</label>
                      <input required name="subject" className="w-full px-4 py-3 rounded-md border border-[#e8e8e8] text-[#1a1a1a] text-sm outline-none focus:border-[#1a1a1a]/40 transition-all bg-white" placeholder="How can we help?" />
                    </div>
                    <div>
                      <label className="text-[#9a9a9a] text-[0.5rem] font-bold tracking-widest uppercase mb-2 block">Message</label>
                      <textarea required name="message" rows="4" className="w-full px-4 py-3 rounded-md border border-[#e8e8e8] text-[#1a1a1a] text-sm outline-none focus:border-[#1a1a1a]/40 transition-all resize-none bg-white" placeholder="Tell us more about your restaurant..." />
                    </div>
                    <motion.button type="submit"
                      className="w-full py-3.5 rounded-md text-sm font-bold tracking-widest uppercase text-white bg-[#1a1a1a] hover:bg-[#333] transition-colors"
                      whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
                    >
                      Send Message
                    </motion.button>
                  </form>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
