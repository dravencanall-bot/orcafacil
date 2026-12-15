// Manda o lembrete em 2 mensagens: 1ª a explicação, 2ª só o Pix copia e cola (fica fácil de copiar).
// O WhatsApp só abre uma mensagem por vez, então são 2 toques.
export default function DuasMensagens({ pronto, codigoPix, mandou, mandouPix, enviar, enviarPix, pro }) {
  return (
    <div className="duas-msgs">
      <button className={`botao grande ${mandou && codigoPix ? '' : 'whatsapp'}`} onClick={enviar} disabled={!pronto}>
        {mandou ? '✓ ' : codigoPix ? '1. ' : ''}Mandar lembrete no WhatsApp {!pro && '🔒'}
      </button>
      {codigoPix && (
        <button className={`botao grande ${mandou ? 'whatsapp' : ''}`} onClick={enviarPix} disabled={!pronto}>
          {mandouPix ? '✓ ' : '2. '}Mandar o Pix copia e cola
        </button>
      )}
      {codigoPix && !mandou && <p className="dica">São 2 mensagens: primeiro a explicação, depois o código do Pix sozinho, pro cliente copiar fácil.</p>}
    </div>
  )
}
