import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Word } from '../types';
import WordCard from './WordCard';

const sense = {
  pos: '動詞',
  meaning: '出発する',
  example: 'The train leaves at seven.',
  exampleJa: '電車は7時に出る。',
};

function word(senseCount: number): Word {
  return {
    id: 'hs1:leave',
    headword: 'leave',
    kind: 'word',
    ipa: '/liːv/',
    senses: Array.from({ length: senseCount }, () => sense),
    note: '',
  } as Word;
}

describe('WordCard の詰めた表示', () => {
  it('意味が複数ある語の答えは詰めた表示にし、発音記号を「答え」の行に出す', () => {
    render(<WordCard word={word(3)} showAnswer />);
    expect(screen.getByRole('article')).toHaveAttribute('data-compact');
    expect(screen.getAllByLabelText('発音記号 /liːv/')).toHaveLength(1);
    expect(screen.getByText('答え', { exact: false })).toBeInTheDocument();
  });

  it('意味が1つの語や、答えを開く前は通常の表示', () => {
    const { rerender } = render(<WordCard word={word(1)} showAnswer />);
    expect(screen.getByRole('article')).not.toHaveAttribute('data-compact');
    expect(screen.getAllByLabelText('発音記号 /liːv/')).toHaveLength(1);
    rerender(<WordCard word={word(3)} showAnswer={false} />);
    expect(screen.getByRole('article')).not.toHaveAttribute('data-compact');
  });
});
