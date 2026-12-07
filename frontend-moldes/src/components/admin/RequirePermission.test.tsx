import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { saveSession } from '../../services/session';
import { sessionUser } from '../../test/factories';
import { RequirePermission } from './RequirePermission';

const renderArea = () =>
  render(
    <MemoryRouter>
      <RequirePermission permission="users">
        <p>Lista de usuários</p>
      </RequirePermission>
    </MemoryRouter>,
  );

describe('RequirePermission', () => {
  it('mostra a área para quem tem a permissão', () => {
    saveSession({ idle_minutes: 5, user: sessionUser({ permissions: ['products', 'users'] }) });
    renderArea();
    expect(screen.getByText('Lista de usuários')).toBeInTheDocument();
  });

  it('para os demais, mostra o aviso e esconde o conteúdo', () => {
    saveSession({ idle_minutes: 5, user: sessionUser({ permissions: ['products'] }) });
    renderArea();

    expect(screen.queryByText('Lista de usuários')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Você não tem acesso a esta área' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao painel' })).toHaveAttribute('href', '/admin');
  });

  it('sem ninguém logado também não mostra', () => {
    renderArea();
    expect(screen.queryByText('Lista de usuários')).not.toBeInTheDocument();
  });
});
