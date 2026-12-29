import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API_BASE } from '../core/api-base';
import { Gasto } from '../core/models';
import { GastosComponent } from './gastos.component';

registerLocaleData(localePt);

function gasto(id: number, criadoEm: string | undefined, dataCompra: string, pago = true): Gasto {
  return {
    id,
    descricao: `Gasto ${id}`,
    categoria: 'OUTROS',
    quantidade: 1,
    valorTotal: 10,
    parcelado: false,
    dataCompra,
    criadoEm,
    parcelas: [{ id, numero: 1, valor: 10, vencimento: dataCompra, pago }]
  };
}

describe('GastosComponent - filtro de últimos lançamentos', () => {
  let fixture: ComponentFixture<GastosComponent>;
  let component: GastosComponent;
  let http: HttpTestingController;

  const ids = () => component.gastosFiltrados.map(g => g.id);

  beforeEach(async () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 28, 22, 30));

    await TestBed.configureTestingModule({
      imports: [GastosComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(GastosComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const listagem = http.expectOne(r => r.url === `${API_BASE}/gastos`);
    expect(listagem.request.params.get('sort')).toBe('id,desc');
    listagem.flush({
      content: [
        gasto(6, '2026-12-28T00:05:00.123456', '2026-01-10'),
        gasto(5, '2026-12-22T00:00:00', '2026-12-22', false),
        gasto(4, '2026-12-21T23:59:59', '2026-12-21'),
        gasto(3, '2026-11-29T08:00:00', '2026-11-29'),
        gasto(2, '2026-11-28T08:00:00', '2026-12-28'),
        gasto(1, undefined, '2026-12-27')
      ]
    });
  });

  afterEach(() => jasmine.clock().uninstall());

  it('mostra todos os gastos por padrão', () => {
    expect(ids()).toEqual([6, 5, 4, 3, 2, 1]);
  });

  it('filtra pela data de lançamento, e não pela data da compra', () => {
    component.setFiltroLancamento('hoje');
    expect(ids()).toEqual([6]);
  });

  it('usa a data da compra quando o gasto não tem data de lançamento', () => {
    component.setFiltroLancamento('7dias');
    expect(ids()).toEqual([6, 5, 1]);
  });

  it('inclui o primeiro dia do período de 30 dias e exclui o anterior', () => {
    component.setFiltroLancamento('30dias');
    expect(ids()).toEqual([6, 5, 4, 3, 1]);
  });

  it('combina com o filtro de status e volta para a primeira página', () => {
    component.paginaAtualGastos = 3;
    component.setFiltro('pendente');
    component.setFiltroLancamento('7dias');
    expect(ids()).toEqual([5]);
    expect(component.paginaAtualGastos).toBe(1);
  });

  it('mantém a caixa de parcelas junto do botão quando a área interna rola', async () => {
    const area = document.createElement('div');
    area.style.cssText = 'position:fixed; top:0; left:0; width:900px; height:200px; overflow-y:auto;';
    document.body.appendChild(area);
    area.appendChild(fixture.nativeElement);
    fixture.detectChanges();

    try {
      const botao: HTMLElement = fixture.nativeElement.querySelectorAll('.botao-ver-parcelas')[2];
      area.scrollTop += botao.getBoundingClientRect().top;
      botao.click();
      const topoInicial = component.parcelasPosicao.top;

      const rolou = new Promise(resolve => area.addEventListener('scroll', resolve, { once: true }));
      area.scrollTop -= 40;
      await rolou;

      expect(component.parcelasPosicao.top).toBeCloseTo(topoInicial + 40, 0);
    } finally {
      area.remove();
    }
  });
});
