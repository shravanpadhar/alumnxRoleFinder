import { canon, hasTerm } from '../jobs/rank';

/** Used only when no AI model is available. */
const SKILLS = `Python;Java;JavaScript;TypeScript;C++;C#;Rust;Scala;Kotlin;Swift;PHP;Ruby;SQL;PostgreSQL;MySQL;MongoDB;Redis;React;Next.js;Angular;Vue;Node.js;Express;Django;Flask;FastAPI;Spring Boot;Machine Learning;Deep Learning;Natural Language Processing;Computer Vision;PyTorch;TensorFlow;scikit-learn;Pandas;NumPy;LangChain;LangGraph;CrewAI;Large Language Models;Retrieval Augmented Generation;Model Context Protocol;Prompt Engineering;Hugging Face;OpenAI;Vector Databases;Pinecone;Docker;Kubernetes;Amazon Web Services;Azure;Google Cloud;Terraform;CI/CD;Git;Linux;Kafka;Spark;Airflow;Snowflake;BigQuery;dbt;Tableau;Power BI;Statistics;Excel;Data Analysis;Data Visualization;MLOps;GraphQL;REST;Microservices;Selenium;Figma`.split(';');

export const findSkills = (text: string) => SKILLS.filter((s) => hasTerm(text, s)).slice(0, 25);

const TITLES = ['AI Engineer', 'ML Engineer', 'Machine Learning Engineer', 'Data Scientist', 'Data Analyst', 'Data Engineer', 'Backend Engineer', 'Backend Developer', 'Frontend Developer', 'Full Stack Developer', 'Software Engineer', 'Software Developer', 'DevOps Engineer', 'Business Analyst', 'Product Manager'];
export const findTitles = (text: string) => TITLES.filter((t) => hasTerm(text, t)).slice(0, 4);

export const uniqueSkills = (list: string[]) => {
  const seen = new Set<string>();
  return list.map((s) => s.trim()).filter((s) => s && s.length <= 60 && !seen.has(canon(s)) && seen.add(canon(s)));
};
