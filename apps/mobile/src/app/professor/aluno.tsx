import { ExigeSessaoProf } from '@/screens/professor/exige-sessao';
import { AlunoNaTurma } from '@/screens/professor/aluno';

export default function Rota() {
  return (
    <ExigeSessaoProf>
      <AlunoNaTurma />
    </ExigeSessaoProf>
  );
}
