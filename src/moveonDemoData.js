const studentNames = [
  'Luna Exemplo', 'Theo Amostra', 'Maya Fictícia', 'Caio Modelo', 'Nina Simulada',
  'Ravi Demonstração', 'Bia Protótipo', 'Enzo Ilustrativo', 'Lia Cenário', 'Davi Inventado',
  'Iris Teste', 'Noah Referência', 'Cora Exemplo', 'Gael Amostra', 'Yara Fictícia',
  'Otto Modelo', 'Mila Simulada', 'Ian Demonstração', 'Eva Protótipo', 'Leo Ilustrativo',
];

export const DEMO_STUDENTS = Object.freeze(studentNames.map((name, index) => {
  const course = index % 2 === 0 ? 'Fotografia' : 'Auxiliar Veterinário'
  const secondaryCourse = course === 'Fotografia' ? 'Auxiliar Veterinário' : 'Fotografia'
  return {
    id: `demo-student-${String(index + 1).padStart(2, '0')}`,
    name,
    email: `aluno${String(index + 1).padStart(2, '0')}@example.test`,
    course,
    courses: index % 4 === 0 ? [course, secondaryCourse] : [course],
    courseProgress: { [course]: (index * 13 + 17) % 101, ...(index % 4 === 0 ? { [secondaryCourse]: (index * 19 + 23) % 101 } : {}) },
    progress: (index * 13 + 17) % 101,
    status: index % 5 === 0 ? 'Desativado' : 'Ativo',
    lastAccessAt: new Date(Date.now() - index * 24 * 60 * 60 * 1000).toISOString(),
    attendanceRate: 45 + ((index * 13) % 56),
    synthetic: true,
  }
}));

export const DEMO_COURSES = Object.freeze([
  Object.freeze({ id: 'fotografia', name: 'Fotografia', status: 'Publicado', synthetic: true }),
  Object.freeze({ id: 'veterinario', name: 'Auxiliar Veterinário', status: 'Publicado', synthetic: true }),
]);

export function getDemoCounts(students = DEMO_STUDENTS, courses = DEMO_COURSES) {
  return {
    activeStudents: students.filter(student => student.status === 'Ativo').length,
    publishedCourses: courses.filter(course => course.status === 'Publicado').length,
  };
}
