import {
    universityOfKentLogo,
    radicalX,
    sorting,
    brandlingVilla,
    outlierLogo,
    humanityFounders,
    rankforge,
    SendStream,
    CuraLink,
    ResumeRocket,
  } from "../assets";
  
export const navLinks = [
  {
    id: "about",
    title: "About",
  },
  {
    id: "work",
    title: "Work",
  },
  {
    id: "projects",
    title: "Projects",
  },
  {
    id: "certifications",
    title: "Certifications",
  },
  {
    id: "contact",
    title: "Contact",
  },
];

const services = [
  {
    title: "React & Next.js",
    icons: ["react", "nextjs"],
    description: "Building modern web applications",
  },
  {
    title: "Node.js",
    icons: ["nodejs"],
    description: "Backend development and APIs",
  },
  {
    title: "TypeScript",
    icons: ["typescript"],
    description: "Type-safe code for reliability",
  },
  {
    title: "WebGL",
    icons: ["webgl"],
    description: "Rendering interactive 3D scenes in the browser",
  },
  {
    title: "Python",
    icons: ["python"],
    description: "Building data pipelines and AI applications",
  },
  {
    title: "RAG",
    icons: ["rag"],
    description: "Retrieval-augmented generation grounded in source documents",
  },
  {
    title: "Codex",
    icons: ["codex"],
    description: "Working with a coding agent on implementation and tests",
  },
  {
    title: "Claude",
    icons: ["claude"],
    description: "Exploring software designs and reviewing code",
  },
  {
    title: "MongoDB",
    icons: ["mongodb"],
    description: "NoSQL database solutions",
  },
  {
    title: "PostgreSQL",
    icons: ["postgresql"],
    description: "Relational database management",
  },
  {
    title: "Docker & Git",
    icons: ["docker", "git"],
    description: "DevOps and version control",
  },
  {
    title: "Microsoft Azure",
    icons: ["azure"],
    description: "Cloud services for applications and AI workloads",
  },
  {
    title: "Google Cloud (GCP)",
    icons: ["googlecloud"],
    description: "Cloud computing, storage and managed services",
  },
];
  
  const experiences = [
      {
        title: "AI Software Engineer",
        company_name: "University of Kent",
        team: "AI@Kent",
        icon: universityOfKentLogo,
        iconSize: { width: 63, height: 34 },
        date: "Present",
        points: [],
      },
      // Humanity Founders
      {
        title: "Full Stack Developer",
        company_name: "Humanity Founders",
        icon: humanityFounders,
        iconBg: "#ffffff",
        date: "Oct 2025 - Nov 2025",
        points: [
          "Architected a full-stack AI healthcare platform with role-based workflows, NLP search and AI-driven summarisation, delivering 95+ Lighthouse performance, <300ms API latency.",
          "Optimised patient–trial matching and expert workflows, achieving 3–5x more relevant matches, 40% higher expert engagement, +56% faster publication review, and <2s end-to-end chat latency."
        ],
      },

      // Outlier
      {
        title: "AI Prompt Engineer",
        company_name: "Outlier",
        icon: outlierLogo,
        iconBg: "#ffffff",
        date: "May 2024 - Apr 2025",
        points: [
          "Engineered data-analysis scripts and prompt-validation frameworks using JavaScript and Python, testing 80+ edge cases and enhancing AI model reliability and coverage.",
          "Developed automated testing and monitoring pipelines that increased model response stability by 70% and significantly reduced production regressions."
        ],
      },

     // Brandling Villa
     {
      title: "Front-End Developer",
      company_name: "The Brandling Villa",
      icon: brandlingVilla,
      iconBg: "#ffffff",
      date: "Feb 2024 - May 2024",
      points: [
        "Rebuilt the website and booking UI using React, Next.js and Tailwind CSS, improving user flow and increasing online bookings by 25%.",
        "Applied WCAG 2.1 accessibility standards and advanced performance techniques (code-splitting, lazy-loading, image optimisation), reducing page load time by 30% and improving overall site usability.",
      ],
    },

    // RadicalX
    {
      title: "Software Engineer Intern",
      company_name: "RadicalX AI",
      icon: radicalX,
      iconBg: "#ffffff",
      date: "Nov 2023 - Feb 2024",
      points: [
        "Delivered production-ready React + TypeScript components for a high-traffic AI chat platform, reducing latency by 35% through optimised rendering, caching strategies, and component-level performance tuning.",
        "Collaborated in Agile sprints across PR reviews and iterative feature delivery, improving UI/UX retention metrics by enhancing responsiveness, usability, and crossflow consistency.",
      ],
    },
  ];
  
  
  const projects = [
    {
      name: "ResumeRocket",
      slug: "resumerocket",
      category: "Desktop application",
      question: "What happens between choosing a role and tailoring a CV for it?",
      screenshot: {
        width: 1883, height: 924,
        caption: "ResumeRocket’s landing page introduces CV tailoring and the desktop app.",
      },
      leads: [
        {
          title: "Follow the desktop workflow",
          text: "The application runs on the desktop with Electron. Its browser automation fills in application forms, and bulk processing handles multiple applications. Those are the parts of the workflow to explore when you want to see how the app saves repeated input.",
        },
        {
          title: "Explore AI-assisted CV tailoring",
          text: "Choose a role and focus on the CV itself. ResumeRocket brings AI-assisted tailoring and applicant tracking system score analysis into the workflow. The landing page introduces this part of the product before you download the desktop app.",
        },
      ],
      description:
        "Available for download with a 7-day free trial! A full-stack desktop application automating job applications end-to-end. Features AI-powered resume tailoring with ATS score analysis, intelligent browser automation for form auto-filling, and bulk job processing. Built with Electron, React, TypeScript, and Node.js, integrating multiple AI providers (Groq, Gemini, Mistral). Published on GitHub, Gumroad, and Microsoft Store.",
      tags: [
        {
          name: "Electron",
          color: "blue-text-gradient",
        },
        {
          name: "React",
          color: "green-text-gradient",
        },
        {
          name: "TypeScript",
          color: "pink-text-gradient",
        },
        {
          name: "Node.js",
          color: "blue-text-gradient",
        },
        {
          name: "Puppeteer",
          color: "green-text-gradient",
        },
      ],
      image: ResumeRocket,
      source_code_link: "https://resumerocketprol.vercel.app/",
    },

    {
      name: "CuraLink",
      slug: "curalink",
      category: "Health research",
      question: "How can someone make sense of the clinical trials they find?",
      screenshot: {
        width: 1720, height: 951,
        caption: "CuraLink’s welcome screen offers separate entry points for patients or caregivers and researchers.",
      },
      leads: [
        {
          title: "Follow trial discovery",
          text: "Start with the patient or caregiver entrance shown in the screenshot. CuraLink connects people with clinical trials and experts, bringing trial listings from ClinicalTrials.gov into the application alongside matching and search.",
        },
        {
          title: "Explore research summaries",
          text: "Follow the research side of the project. CuraLink integrates PubMed publications and uses Gemini to summarise research content. The trial search and the publication summary are two different ways into the same research area.",
        },
      ],
      description:
        "An innovative full-stack application connecting patients with clinical trials, medical experts, and research publications. Built with Next.js, Express.js, TypeScript, and PostgreSQL, featuring Google Gemini AI for intelligent matching and content summarization. Integrates PubMed, ClinicalTrials.gov, and ORCID APIs with real-time chat, forums, and responsive design. Deployed on Render and Vercel.",
      tags: [
        {
          name: "React",
          color: "blue-text-gradient",
        },
        {
          name: "Node.js",
          color: "pink-text-gradient",
        },
        {
          name: "TypeScript",
          color: "green-text-gradient",
        },
        {
          name: "PostgreSQL",
          color: "pink-text-gradient",
        },
        {
          name: "TailwindCSS",
          color: "blue-text-gradient",
        },
        {
          name: "Next.js",
          color: "green-text-gradient",
        },
      ],
      image: CuraLink,
      source_code_link: "https://cura-link-hackathon-shoaib-mohammed.vercel.app/",
    },

     {
      name: "RankForge",
      slug: "rankforge",
      category: "Search analytics",
      question: "How do you go from a change in keyword rankings to something you can act on?",
      screenshot: {
        width: 1727, height: 814,
        caption: "The RankForge landing page links to its search optimisation platform and product demo.",
      },
      leads: [
        {
          title: "Follow a keyword ranking",
          text: "Begin with a search term. RankForge tracks keyword rankings as part of its website SEO analysis, giving the person working on the site a specific measure to follow.",
        },
        {
          title: "Read an SEO report",
          text: "Start with the site as a whole. RankForge combines website analysis with AI-powered insights and reports, giving site owners a way to go from individual measurements to suggested improvements.",
        },
      ],
      description:
        "RankForge is a comprehensive, full-stack SEO analysis and optimization platform. It empowers users to analyze website SEO, track keyword rankings, and generate actionable AI-powered insights and reports. Built with React, Node.js, Tailwind CSS, and MongoDB, RankForge is designed for modern web performance and security.",
      tags: [
        {
          name: "React",
          color: "blue-text-gradient",
        },
        {
          name: "Node.js",
          color: "pink-text-gradient",
        },
        {
          name: "TailwindCSS",
          color: "green-text-gradient",
        },
        {
          name: "MongoDB",
          color: "pink-text-gradient",
        },
      ],
      image: rankforge,
      source_code_link: "https://seo-rankforge.vercel.app/",
    },

    {
      name: "SendStream",
      slug: "sendstream",
      category: "Email automation",
      question: "What can you learn about an email campaign after scheduling it?",
      screenshot: {
        width: 1888, height: 944,
        caption: "SendStream’s landing page introduces newsletter automation and links to the product’s features.",
      },
      leads: [
        {
          title: "Follow campaign scheduling",
          text: "Start before a newsletter goes out. SendStream lets its users schedule and automate email campaigns with a Mailchimp integration. The product page introduces the workflow from creating a newsletter to sending it.",
        },
        {
          title: "Explore campaign analytics",
          text: "Pick up the story after the send. SendStream provides real-time campaign analytics, so the same platform used to schedule a newsletter can also be used to follow its performance.",
        },
      ],
      description:
        "SendStream is a SaaS platform I built to automate, schedule, and analyze email campaigns with seamless Mailchimp integration. In beta, it has processed 1,000+ newsletters and managed over 10,000 subscribers for early users. Built with Next.js and Node.js, it delivers real-time analytics, secure flows, and a modern, user-friendly experience.",
      tags: [
        {
          name: "React",
          color: "blue-text-gradient",
        },
        {
          name: "Node.js",
          color: "pink-text-gradient",
        },
        {
          name: "TypeScript",
          color: "green-text-gradient",
        },
        {
          name: "MongoDB",
          color: "pink-text-gradient",
        },
        {
          name: "TailwindCSS",
          color: "blue-text-gradient",
        },
        {
          name: "Next.js",
          color: "green-text-gradient",
        },
      ],
      image: SendStream,
      source_code_link: "https://send-stream.vercel.app/",
    },

     {
      name: "Sort Your Life with Algo",
      slug: "sort-your-life-with-algo",
      category: "Interactive visualisation",
      question: "What changes when two algorithms sort the same input?",
      screenshot: {
        width: 1193, height: 863,
        caption: "The sorting tool pairs a bar visualisation with speed controls and a time-complexity panel.",
      },
      leads: [
        {
          title: "Follow Bubble Sort",
          text: "Watch neighbouring values trade places. The bars make each movement visible, and the speed control lets you slow the sequence down. Use the complexity panel to connect what you see with the algorithm’s running time.",
        },
        {
          title: "Compare Merge Sort",
          text: "Switch algorithms and look for a different pattern. Merge Sort combines sorted groups of values. Compare that movement with Bubble Sort’s neighbouring swaps, then compare the time complexities displayed by the tool.",
        },
      ],
      description:
        "  The Modern Sorting Tool is a responsive, web-based application built with React and Tailwind CSS that brings sorting algorithms to life. It allows users to visualize classic algorithms like Bubble Sort, Merge Sort, and more, with controls for interaction. The tool also includes a search feature and displays the time complexity of each algorithm, making it a great educational resource.",
      tags: [
        {
          name: "HTML",
          color: "blue-text-gradient",
        },
        {
          name: "CSS",
          color: "green-text-gradient",
        },
        {
          name: "JavaScript",
          color: "pink-text-gradient",
        },
      ],
      image: sorting,
      source_code_link: "https://sort-yourlife-with-algo.vercel.app/",
    },

    // {
    //   name: "3D Porfolio",
    //   description:
    //     "My personal portfolio stands as a testament to my expertise and capabilities in the realm of web development. Leveraging a robust tech stack comprising React, Three.js, and Tailwind CSS, I showcase a seamless fusion of creativity and technical proficiency.",
    //   tags: [
    //     {
    //       name: "React",
    //       color: "blue-text-gradient",
    //     },
    //     {
    //       name: "ThreeJS",
    //       color: "green-text-gradient",
    //     },
    //     {
    //       name: "TailwindCSS",
    //       color: "pink-text-gradient",
    //     },
    //   ],
    //   image: portfolio,
    //   source_code_link: "https://shoaib3-dportfolio.netlify.app/",
    // },
   
    // {
    //   name: "The Brandling Villa",
    //   description:
    //     "A pub restaurant website for a client. This is a static version with limited number of features, yet scalable for future usage. This was a Volunteered project, when I started web development.",
    //   tags: [
    //     {
    //       name: "React",
    //       color: "green-text-gradient",
    //     },
    //     {
    //       name: "HTML",
    //       color: "green-text-gradient",
    //     },
    //     {
    //       name: "CSS",
    //       color: "pink-text-gradient",
    //     },
    //   ],
    //   image: VolunteerVilla,
    //   source_code_link: "https://villa-restaurant.vercel.app/",
    // },
    // {
    //   name: "Roar",
    //   description:
    //     "Built with React Native for seamless user experiences, Animatable for captivating animations, and integrated with the dependable backend systems of Appwrite, this app showcases impressive design and functionality, enabling seamless sharing of AI videos within the community. As a learning experience, this was one of the toughest project.",
    //   tags: [
    //     {
    //       name: "React Native",
    //       color: "blue-text-gradient",
    //     },
    //     {
    //       name: "Expo",
    //       color: "pink-text-gradient",
    //     },
    //     {
    //       name: "Nativewind",
    //       color: "green-text-gradient",
    //     },
    //     {
    //       name: "Animatable",
    //       color: "pink-text-gradient",
    //     },
    //     {
    //       name: "Appwrite",
    //       color: "blue-text-gradient",
    //     },
    //   ],
    //   image: reactNative,
    //   source_code_link: "https://github.com/Shoaib-2/Roar-react-native-",
    // },
  ];
  
  
  export { services, experiences, projects };
