import { expect } from 'chai';
import { describe, it } from 'mocha';

import { Library, type NodeDef } from '../../src/lib/library';
import { setViewOffset } from '../../src/lib/viewOffset';
import { asAdapter, FakeAdapter, flush } from './helpers/fakeAdapter';

const NODES: Record<string, NodeDef> = {
    'playing.metadata.viewoffset': {
        description: 'Last viewing position in milliseconds',
        role: 'value',
        type: 'number',
    },
};

const PREFIX = '_playing.tv-uuid1';
const STATE = `${PREFIX}.Metadata.viewOffset`;

/** Library with a fake adapter, without the records of the objects the constructor creates. */
async function createLibrary(): Promise<{ adapter: FakeAdapter; library: Library }> {
    const adapter = new FakeAdapter();
    const library = new Library(asAdapter(adapter), { nodes: JSON.parse(JSON.stringify(NODES)) });
    await flush();
    adapter.resetRecords();
    return { adapter, library };
}

describe('setViewOffset', () => {
    it('creates the number state object and writes the position', async () => {
        const { adapter, library } = await createLibrary();

        await setViewOffset(library, new Set(), PREFIX, 5000);

        expect(adapter.objectsFor(STATE)).to.have.length(1);
        expect(adapter.objectsFor(STATE)[0].type).to.equal('state');
        expect(adapter.objectsFor(STATE)[0].common).to.include({ role: 'value', type: 'number', write: false });
        expect(adapter.valuesFor(STATE)).to.deep.equal([5000]);
    });

    // #736: the getStates loop on start fills the cache also for a state without object, so
    // Library.set() alone never creates the object afterwards.
    it('creates the object although the state is already cached (state without object)', async () => {
        const { adapter, library } = await createLibrary();
        library.setDeviceState(STATE, 1000);

        await setViewOffset(library, new Set(), PREFIX, 2000);

        expect(adapter.objectsFor(STATE)).to.have.length(1);
        expect(adapter.objectsFor(STATE)[0].type).to.equal('state');
        expect(adapter.objectsFor(STATE)[0].common.type).to.equal('number');
        expect(adapter.valuesFor(STATE)).to.deep.equal([2000]);
    });

    it('makes sure of the object only once per player', async () => {
        const { adapter, library } = await createLibrary();
        const ensured = new Set<string>();
        library.setDeviceState(STATE, 1000);
        library.setDeviceState('_playing.other-uuid2.Metadata.viewOffset', 1000);

        await setViewOffset(library, ensured, PREFIX, 2000);
        await setViewOffset(library, ensured, PREFIX, 3000);
        await setViewOffset(library, ensured, PREFIX, 4000);
        await setViewOffset(library, ensured, '_playing.other-uuid2', 2000);

        expect(adapter.objectsFor(STATE)).to.have.length(1);
        expect(adapter.objectsFor('_playing.other-uuid2.Metadata.viewOffset')).to.have.length(1);
        expect(adapter.valuesFor(STATE)).to.deep.equal([2000, 3000, 4000]);
        expect([...ensured]).to.deep.equal([PREFIX, '_playing.other-uuid2']);
    });

    it('keeps the written position in the cache for the next count-up', async () => {
        const { library } = await createLibrary();

        await setViewOffset(library, new Set(), PREFIX, 7000);

        expect(library.getDeviceState(STATE)).to.equal(7000);
    });
});
