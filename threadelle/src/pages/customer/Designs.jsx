import { useNavigate } from 'react-router-dom';
import Badge from '../../components/Badge';
import DesignThumb from '../../components/DesignThumb';
import DropZone from '../../components/DropZone';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import { useCustomerData } from '../../context/CustomerDataContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import useDesignViewer from '../../hooks/useDesignViewer';
import { checkFile } from '../../utils/files';

export default function Designs() {
  const data = useCustomerData();
  const modal = useModal();
  const toast = useToast();
  const navigate = useNavigate();
  const view = useDesignViewer();

  async function addFile(file) {
    const error = checkFile(file);
    if (error) return toast(error, 'error');
    try {
      await data.uploadDesign(file.name.replace(/\.[^.]+$/, ''), file);
      toast('Design uploaded. We will review it within 1 business day.');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  function askDelete(design) {
    const used = data.orders.some((o) => o.designId === design.id && o.status !== 'cancelled');
    if (used) return toast('This design is used by an order, so it can’t be deleted.', 'error');
    const inLayout = data.designs.find((x) => x.kind === 'layout' && x.layers.some((l) => l.sourceId === design.id));
    if (inLayout) return toast('This picture is used in “' + inLayout.name + '”. Remove it there first.', 'error');
    modal.open({
      title: 'Delete this design?',
      danger: true,
      ok: 'Delete',
      no: 'Keep it',
      body: <p className="mute">{design.kind === 'layout' ? 'The design will be removed. Your pictures stay in My designs.' : 'The file will be removed from your account.'}</p>,
      async onOk() {
        if (await data.deleteDesign(design.id)) toast('Design deleted.', 'info');
      },
    });
  }

  return (
    <>
      <PageHeader
        title="My designs"
        cta={
          <button className="btn" onClick={() => navigate('/customer/designs/editor')}>
            <Icon name="palette" /> Create a design
          </button>
        }
      />
      <p className="mute" style={{ marginBottom: '1rem' }}>
        Upload a finished file, or open the design editor to place your pictures anywhere on the front, back and sleeves.
      </p>
      <DropZone onFile={addFile}>
        <b>Drop artwork here to add a design</b>
        <br />
        <span className="mute sm">PNG, JPG, SVG or PDF · 10 MB max</span>
      </DropZone>

      <div className="stack" style={{ marginTop: '1rem' }}>
        {data.designs.length === 0 && (
          <div className="card empty">
            <b>No designs yet</b>
            Upload artwork to get started.
          </div>
        )}
        {data.designs.map((d) => (
          <div className="card row" key={d.id}>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <DesignThumb design={d} size={64} onClick={() => view(d)} />
              <div>
                <b>{d.name}</b>
                <div className="mute sm">{d.file}</div>
                {d.status === 'rejected' && d.note && (
                  <div className="sm" style={{ marginTop: '.3rem' }}>
                    <b>Reason:</b> {d.note}
                  </div>
                )}
              </div>
            </div>
            <div className="acts">
              <Badge status={d.status} />
              {d.kind === 'layout' && (
                <button className="btn ghost s" onClick={() => navigate('/customer/designs/editor/' + d.id)}>
                  Edit
                </button>
              )}
              {d.status !== 'rejected' && (
                <button className="btn ghost s" onClick={() => navigate('/customer/new', { state: { designId: d.id } })}>
                  Use in new order
                </button>
              )}
              <button className="btn danger s" onClick={() => askDelete(d)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
