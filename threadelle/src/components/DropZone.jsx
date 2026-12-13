import { useState } from 'react';

// A box where you can drop a file or click to choose one
export default function DropZone({ onFile, children, ...rest }) {
  const [over, setOver] = useState(false);

  return (
    <label
      className={'drop' + (over ? ' over' : '')}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
      }}
      {...rest}
    >
      <input
        type="file"
        accept=".png,.jpg,.jpeg,.svg,.pdf"
        onChange={(e) => {
          if (e.target.files[0]) onFile(e.target.files[0]);
          e.target.value = ''; // so choosing the same file again still works
        }}
      />
      {children}
    </label>
  );
}
